using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using DinaricChords.Api.Features.Identity;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Xunit;

namespace DinaricChords.IntegrationTests;

public sealed class IdentityTests(PostgreSqlFixture postgres) : IClassFixture<PostgreSqlFixture>
{
    private const string Callback = "dinaricchords://oauth/callback";

    [Fact]
    public async Task CodeFlowEnforcesPkceOwnershipMfaCsrfAndRevocation()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        await using var api = new CatalogApiFactory(database.Database.GetConnectionString()!, NewSettings());
        using var http = api.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false, HandleCookies = false
        });
        await using var scope = api.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var settings = services.GetRequiredService<IdentitySettings>();
        await IdentityProvisioning.ConfigureAsync(services, settings, development: true);
        await IdentityProvisioning.ConfigureAsync(services, settings, development: true);
        var users = services.GetRequiredService<UserManager<AccountUser>>();
        var first = new AccountUser { UserName = "first@example.invalid", Email = "first@example.invalid", EmailConfirmed = true };
        var other = new AccountUser { UserName = "other@example.invalid", Email = "other@example.invalid", EmailConfirmed = true };
        Assert.True((await users.CreateAsync(first)).Succeeded);
        Assert.True((await users.CreateAsync(other)).Succeeded);
        Assert.True((await users.AddToRoleAsync(first, AccountPolicies.Administrator)).Succeeded);
        Assert.True((await users.SetTwoFactorEnabledAsync(first, true)).Succeeded);

        using var unauthenticated = await http.GetAsync("/api/v1/users/me");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthenticated.StatusCode);
        using var registration = await http.GetAsync("/Identity/Account/Register");
        Assert.Equal(HttpStatusCode.NotFound, registration.StatusCode);
        using var missingPkce = await http.GetAsync(AuthorizationUrl(null));
        Assert.DoesNotContain("code=", missingPkce.Headers.Location?.ToString() ?? "");
        Assert.True((int)missingPkce.StatusCode is 302 or 400);

        var passwordsOnly = await IssueTokensAsync(http, services, first, mfa: false);
        Assert.DoesNotContain(new JsonWebToken(passwordsOnly.IdToken).Claims,
            claim => claim.Type == "role" && claim.Value == AccountPolicies.Administrator);
        var tokens = await IssueTokensAsync(http, services, first, mfa: true);
        var principal = new ClaimsPrincipal(new ClaimsIdentity(new JsonWebToken(tokens.IdToken).Claims,
            IdentitySetup.Browser, "name", "role"));
        Assert.True(principal.HasClaim(AccountPolicies.AssuranceClaim, "mfa"), "MFA assurance is missing from the identity token.");
        Assert.True(principal.IsInRole(AccountPolicies.Administrator), "Administrator role is missing from the identity token.");
        Assert.NotNull(await services.GetRequiredService<AccountSessions>().FindActiveAsync(principal, CancellationToken.None));
        Assert.True((await services.GetRequiredService<IAuthorizationService>()
            .AuthorizeAsync(principal, AccountPolicies.Administrator)).Succeeded);

        using var native = await SendAsync(http, HttpMethod.Get, "/api/v1/users/me", bearer: tokens.AccessToken);
        Assert.Equal(HttpStatusCode.OK, native.StatusCode);
        Assert.Equal(first.Id, (await native.Content.ReadFromJsonAsync<AccountProfile>())!.Id);

        var cookie = await CompleteBrowserLoginAsync(http, services, first);
        using var preflight = new HttpRequestMessage(HttpMethod.Options, "/api/v1/users/me/preferences");
        preflight.Headers.Add("Origin", "https://web.localhost");
        preflight.Headers.Add("Access-Control-Request-Method", "PUT");
        preflight.Headers.Add("Access-Control-Request-Headers", "content-type,x-csrf-token");
        using var preflightResponse = await http.SendAsync(preflight);
        Assert.Equal(HttpStatusCode.NoContent, preflightResponse.StatusCode);
        Assert.Equal("https://web.localhost", Assert.Single(preflightResponse.Headers.GetValues("Access-Control-Allow-Origin")));
        Assert.Equal("true", Assert.Single(preflightResponse.Headers.GetValues("Access-Control-Allow-Credentials")));
        var preferences = new { userId = other.Id, displayName = "Jutro", theme = "dark", chordNotation = "balkan" };
        using var unprotected = await SendAsync(http, HttpMethod.Put, "/api/v1/users/me/preferences", cookie, body: preferences);
        Assert.Equal(HttpStatusCode.Forbidden, unprotected.StatusCode);
        using var csrf = await SendAsync(http, HttpMethod.Get, "/api/v1/session/csrf", cookie);
        Assert.Equal(HttpStatusCode.OK, csrf.StatusCode);
        Assert.True(csrf.Headers.CacheControl!.NoStore);
        var csrfHeader = Assert.Single(csrf.Headers.GetValues("Set-Cookie"));
        Assert.Contains("secure", csrfHeader, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("httponly", csrfHeader, StringComparison.OrdinalIgnoreCase);
        var browserCookies = $"{cookie}; {csrfHeader.Split(';')[0]}";
        var requestToken = (await csrf.Content.ReadFromJsonAsync<CsrfToken>())!.Token;
        using var update = await SendAsync(http, HttpMethod.Put, "/api/v1/users/me/preferences", browserCookies, requestToken,
            body: preferences);
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.Equal(first.Id, (await update.Content.ReadFromJsonAsync<AccountProfile>())!.Id);
        Assert.Equal("system", (await database.Set<AccountUser>().AsNoTracking().SingleAsync(user => user.Id == other.Id)).Theme);

        using var logout = await SendAsync(http, HttpMethod.Post, "/api/v1/session/logout", browserCookies, requestToken);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        using var revokedBrowser = await SendAsync(http, HttpMethod.Get, "/api/v1/users/me", cookie);
        Assert.Equal(HttpStatusCode.Forbidden, revokedBrowser.StatusCode);
        var mobileLogoutUrl = QueryHelpers.AddQueryString("/connect/logout", new Dictionary<string, string?>
        {
            ["id_token_hint"] = tokens.IdToken, ["post_logout_redirect_uri"] = "dinaricchords://oauth/logout"
        });
        using var mobileLogout = await http.GetAsync(mobileLogoutUrl);
        Assert.Equal(HttpStatusCode.Redirect, mobileLogout.StatusCode);
        Assert.Equal("dinaricchords://oauth/logout", mobileLogout.Headers.Location?.GetLeftPart(UriPartial.Path));
        using var revoked = await SendAsync(http, HttpMethod.Get, "/api/v1/users/me", bearer: tokens.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, revoked.StatusCode);
        using var refresh = await http.PostAsync("/connect/token", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["grant_type"] = "refresh_token", ["client_id"] = IdentitySetup.NativeClient, ["refresh_token"] = tokens.RefreshToken
        }));
        Assert.Equal(HttpStatusCode.BadRequest, refresh.StatusCode);
    }

    [Fact]
    public async Task IdentityPagesConfirmEmailAndRecoverTheAccountWithDeliveredLinks()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        var settings = NewSettings();
        settings["Identity:RegistrationEnabled"] = "true";
        settings["Identity:Smtp:Host"] = "mail.example.invalid";
        settings["Identity:Smtp:From"] = "account@example.invalid";
        var mail = new TestEmailSender();
        await using var api = new CatalogApiFactory(database.Database.GetConnectionString()!, settings,
            services => services.AddSingleton<IEmailSender>(mail));
        using var http = api.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false
        });
        const string email = "new@example.invalid";
        var password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)) + "a!";
        var resetPassword = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)) + "z!";
        using var register = await SubmitIdentityFormAsync(http, "/Identity/Account/Register", new()
        {
            ["Input.Email"] = email, ["Input.Password"] = password, ["Input.ConfirmPassword"] = password
        });
        Assert.Equal(HttpStatusCode.Redirect, register.StatusCode);
        Assert.Equal(email, mail.Recipient);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<AccountUser>>();
            Assert.False(await users.IsEmailConfirmedAsync((await users.FindByEmailAsync(email))!));
        }

        using var confirmation = await http.GetAsync(mail.Link("ConfirmEmail"));
        Assert.Equal(HttpStatusCode.OK, confirmation.StatusCode);
        using var request = await SubmitIdentityFormAsync(http, "/Identity/Account/ForgotPassword", new() { ["Input.Email"] = email });
        Assert.Equal(HttpStatusCode.Redirect, request.StatusCode);
        var resetLink = mail.Link("ResetPassword");
        var page = await http.GetStringAsync(resetLink);
        using var reset = await SubmitIdentityFormAsync(http, resetLink, new()
        {
            ["Input.Email"] = email, ["Input.Code"] = HiddenValue(page, "Input.Code"),
            ["Input.Password"] = resetPassword, ["Input.ConfirmPassword"] = resetPassword
        });
        Assert.Equal(HttpStatusCode.Redirect, reset.StatusCode);
        await using var check = api.Services.CreateAsyncScope();
        var manager = check.ServiceProvider.GetRequiredService<UserManager<AccountUser>>();
        var account = (await manager.FindByEmailAsync(email))!;
        Assert.True(await manager.IsEmailConfirmedAsync(account));
        Assert.True(await manager.CheckPasswordAsync(account, resetPassword));
        Assert.False(await manager.CheckPasswordAsync(account, password));
    }

    [Fact]
    public async Task BrowserAndBearerSessionsSurviveRestartAndCertificateRotation()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        var directory = Directory.CreateTempSubdirectory("dc-identity-").FullName;
        var connectionString = database.Database.GetConnectionString()!;
        try
        {
            var settings = NewSettings();
            var password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
            settings["Identity:KeyDirectory"] = directory;
            settings["Identity:CertificatePassword"] = password;
            settings["Identity:SigningCertificatePath"] = WriteCertificate(directory, "signing-a", password, 10, X509KeyUsageFlags.DigitalSignature);
            settings["Identity:EncryptionCertificatePath"] = WriteCertificate(directory, "encryption-a", password, 10, X509KeyUsageFlags.KeyEncipherment);
            var clientOptions = new WebApplicationFactoryClientOptions
            {
                BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false, HandleCookies = false
            };
            string browserCookie;
            string oldAccessToken;
            await using (var firstApi = new CatalogApiFactory(connectionString, settings))
            using (var firstClient = firstApi.CreateClient(clientOptions))
            await using (var scope = firstApi.Services.CreateAsyncScope())
            {
                var services = scope.ServiceProvider;
                await IdentityProvisioning.ConfigureAsync(services, services.GetRequiredService<IdentitySettings>(), development: true);
                var user = new AccountUser { UserName = "rotate@example.invalid", Email = "rotate@example.invalid", EmailConfirmed = true };
                Assert.True((await services.GetRequiredService<UserManager<AccountUser>>().CreateAsync(user)).Succeeded);
                oldAccessToken = (await IssueTokensAsync(firstClient, services, user, mfa: false)).AccessToken;
                browserCookie = await CompleteBrowserLoginAsync(firstClient, services, user);
            }

            settings["Identity:PreviousSigningCertificatePath"] = settings["Identity:SigningCertificatePath"];
            settings["Identity:PreviousEncryptionCertificatePath"] = settings["Identity:EncryptionCertificatePath"];
            settings["Identity:SigningCertificatePath"] = WriteCertificate(directory, "signing-b", password, 20, X509KeyUsageFlags.DigitalSignature);
            settings["Identity:EncryptionCertificatePath"] = WriteCertificate(directory, "encryption-b", password, 20, X509KeyUsageFlags.KeyEncipherment);
            await using var restarted = new CatalogApiFactory(connectionString, settings);
            using var restartedClient = restarted.CreateClient(clientOptions);
            using var browser = await SendAsync(restartedClient, HttpMethod.Get, "/api/v1/users/me", browserCookie);
            using var bearer = await SendAsync(restartedClient, HttpMethod.Get, "/api/v1/users/me", bearer: oldAccessToken);
            Assert.Equal(HttpStatusCode.OK, browser.StatusCode);
            Assert.Equal(HttpStatusCode.OK, bearer.StatusCode);
            using var response = await restartedClient.GetAsync("/.well-known/jwks");
            response.EnsureSuccessStatusCode();
            using var jwks = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
            Assert.Equal(2, jwks.RootElement.GetProperty("keys").GetArrayLength());
        }
        finally
        {
            foreach (var file in Directory.EnumerateFiles(directory)) File.Delete(file);
            Directory.Delete(directory);
        }
    }

    private static string WriteCertificate(string directory, string name, string password, int days, X509KeyUsageFlags usage)
    {
        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest($"CN={name}", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        request.CertificateExtensions.Add(new X509KeyUsageExtension(usage, critical: true));
        using var certificate = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddDays(days));
        var path = Path.Combine(directory, name + ".pfx");
        File.WriteAllBytes(path, certificate.Export(X509ContentType.Pfx, password));
        return path;
    }

    private static Dictionary<string, string?> NewSettings() => new()
    {
        ["Identity:Enabled"] = "true", ["Identity:Issuer"] = "https://localhost",
        ["Identity:WebOrigin"] = "https://web.localhost", ["Identity:NativeRedirectUri"] = Callback,
        ["Identity:NativeLogoutUri"] = "dinaricchords://oauth/logout",
        ["Identity:WebClientSecret"] = Convert.ToHexString(RandomNumberGenerator.GetBytes(32))
    };

    private static async Task<HttpResponseMessage> SubmitIdentityFormAsync(HttpClient http, string path, Dictionary<string, string> fields)
    {
        fields["__RequestVerificationToken"] = HiddenValue(await http.GetStringAsync(path), "__RequestVerificationToken");
        return await http.PostAsync(path, new FormUrlEncodedContent(fields));
    }

    private static string HiddenValue(string html, string name)
    {
        var input = Regex.Match(html, $"<input[^>]*name=\"{Regex.Escape(name)}\"[^>]*>");
        var value = Regex.Match(input.Value, "value=\"([^\"]+)\"");
        Assert.True(value.Success, $"Expected an Identity form field named {name}.");
        return WebUtility.HtmlDecode(value.Groups[1].Value);
    }

    private sealed class TestEmailSender : IEmailSender
    {
        internal string? Recipient { get; private set; }
        private string content = "";

        public Task SendEmailAsync(string email, string subject, string htmlMessage)
        {
            Recipient = email;
            content = htmlMessage;
            return Task.CompletedTask;
        }

        internal string Link(string expectedPage)
        {
            var href = Regex.Match(content, "href=['\"]([^'\"]+)['\"]");
            Assert.True(href.Success, "Expected a link in the Identity email.");
            var uri = new Uri(WebUtility.HtmlDecode(href.Groups[1].Value));
            Assert.Equal("localhost", uri.Host);
            Assert.EndsWith($"/Account/{expectedPage}", uri.AbsolutePath);
            return uri.PathAndQuery;
        }
    }

    private static async Task<string> CompleteBrowserLoginAsync(HttpClient http, IServiceProvider services, AccountUser user)
    {
        using var login = await http.GetAsync("/session/login");
        Assert.Equal(HttpStatusCode.Redirect, login.StatusCode);
        var loginCookies = string.Join("; ", login.Headers.GetValues("Set-Cookie").Select(value => value.Split(';')[0]));
        var userPrincipal = await services.GetRequiredService<SignInManager<AccountUser>>().CreateUserPrincipalAsync(user);
        using var authorize = await SendAsync(http, HttpMethod.Get, login.Headers.Location!.AbsoluteUri,
            Cookie(services, IdentityConstants.ApplicationScheme, userPrincipal));
        Assert.Equal(HttpStatusCode.Redirect, authorize.StatusCode);
        using var callback = await SendAsync(http, HttpMethod.Get, authorize.Headers.Location!.AbsoluteUri, loginCookies);
        Assert.Equal(HttpStatusCode.Redirect, callback.StatusCode);
        Assert.Equal("https://web.localhost/", callback.Headers.Location?.AbsoluteUri);
        var browserCookie = Assert.Single(callback.Headers.GetValues("Set-Cookie"), value => value.StartsWith("__Host-dc-web="));
        Assert.Contains("secure", browserCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("httponly", browserCookie, StringComparison.OrdinalIgnoreCase);
        return browserCookie.Split(';')[0];
    }

    private static string AuthorizationUrl(string? challenge) => QueryHelpers.AddQueryString("/connect/authorize",
        new Dictionary<string, string?>
        {
            ["client_id"] = IdentitySetup.NativeClient, ["response_type"] = "code", ["redirect_uri"] = Callback,
            ["scope"] = "openid offline_access", ["state"] = "fixture-state",
            ["code_challenge"] = challenge, ["code_challenge_method"] = challenge is null ? null : "S256"
        });

    private static async Task<(string AccessToken, string IdToken, string RefreshToken)> IssueTokensAsync(
        HttpClient http, IServiceProvider services, AccountUser user, bool mfa)
    {
        var principal = await services.GetRequiredService<SignInManager<AccountUser>>().CreateUserPrincipalAsync(user);
        if (mfa) ((ClaimsIdentity)principal.Identity!).AddClaim(new Claim("amr", "mfa"));
        var cookie = Cookie(services, IdentityConstants.ApplicationScheme, principal);
        var verifier = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(40));
        var challenge = WebEncoders.Base64UrlEncode(SHA256.HashData(Encoding.ASCII.GetBytes(verifier)));
        using var response = await SendAsync(http, HttpMethod.Get, AuthorizationUrl(challenge), cookie);
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        var fields = QueryHelpers.ParseQuery(response.Headers.Location!.Query);
        Assert.True(fields.ContainsKey("code"), "The authorization redirect did not contain a code.");
        using var exchange = await http.PostAsync("/connect/token", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["grant_type"] = "authorization_code", ["client_id"] = IdentitySetup.NativeClient,
            ["redirect_uri"] = Callback, ["code"] = fields["code"].ToString(), ["code_verifier"] = verifier
        }));
        exchange.EnsureSuccessStatusCode();
        await using var stream = await exchange.Content.ReadAsStreamAsync();
        using var json = await JsonDocument.ParseAsync(stream);
        return (json.RootElement.GetProperty("access_token").GetString()!,
            json.RootElement.GetProperty("id_token").GetString()!, json.RootElement.GetProperty("refresh_token").GetString()!);
    }

    private static string Cookie(IServiceProvider services, string scheme, ClaimsPrincipal principal)
    {
        var config = services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>().Get(scheme);
        var properties = new AuthenticationProperties { IssuedUtc = DateTimeOffset.UtcNow,
            ExpiresUtc = DateTimeOffset.UtcNow.AddMinutes(10) };
        return $"{config.Cookie.Name}={config.TicketDataFormat.Protect(new AuthenticationTicket(principal, properties, scheme))}";
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient http, HttpMethod method, string url,
        string? cookie = null, string? csrf = null, string? bearer = null, object? body = null)
    {
        using var request = new HttpRequestMessage(method, url);
        if (cookie is not null) request.Headers.Add("Cookie", cookie);
        if (csrf is not null) request.Headers.Add("X-CSRF-TOKEN", csrf);
        if (bearer is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
        if (body is not null) request.Content = JsonContent.Create(body);
        return await http.SendAsync(request);
    }
}
