using System.Buffers.Binary;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Channels;
using DinaricChords.Api.Features.Catalog;
using DinaricChords.Api.Features.Identity;
using DinaricChords.Arrangements.Application;
using DinaricChords.Catalog.Application;
using DinaricChords.Catalog.Domain;
using DinaricChords.Identity;
using DinaricChords.Search.Application;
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
        Assert.DoesNotContain("Forgot your password?", await http.GetStringAsync("/Identity/Account/Login"));
        using var recovery = await http.GetAsync("/Identity/Account/ForgotPassword");
        Assert.Equal(HttpStatusCode.NotFound, recovery.StatusCode);
        using var missingPkce = await http.GetAsync(AuthorizationUrl(null));
        Assert.DoesNotContain("code=", missingPkce.Headers.Location?.ToString() ?? "");
        Assert.True((int)missingPkce.StatusCode is 302 or 400);

        var passwordsOnly = await IssueTokensAsync(http, services, first, mfa: false);
        Assert.DoesNotContain(new JsonWebToken(passwordsOnly.IdToken).Claims,
            claim => claim.Type == "role" && claim.Value == AccountPolicies.Administrator);
        var tokens = await IssueTokensAsync(http, services, first, mfa: true);
        var jwt = new JsonWebToken(tokens.AccessToken);
        Assert.False(jwt.IsEncrypted);
        Assert.Equal("at+jwt", jwt.Typ);
        Assert.Contains(IdentitySetup.ApiAudience, jwt.Audiences);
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
        using var identityToken = await SendAsync(http, HttpMethod.Get, "/api/v1/users/me", bearer: tokens.IdToken);
        Assert.Equal(HttpStatusCode.Unauthorized, identityToken.StatusCode);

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
    public async Task GuestSubmissionsBecomePublicOnlyAfterAnAdministratorClearsTheExactArrangement()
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
        await IdentityProvisioning.ConfigureAsync(services, services.GetRequiredService<IdentitySettings>(), development: true);
        var users = services.GetRequiredService<UserManager<AccountUser>>();
        var administrator = new AccountUser { UserName = "reviewer@example.invalid", Email = "reviewer@example.invalid", EmailConfirmed = true };
        Assert.True((await users.CreateAsync(administrator)).Succeeded);
        Assert.True((await users.AddToRoleAsync(administrator, AccountPolicies.Administrator)).Succeeded);
        Assert.True((await users.SetTwoFactorEnabledAsync(administrator, true)).Succeeded);
        var musician = new AccountUser { UserName = "player@example.invalid", Email = "player@example.invalid", EmailConfirmed = true };
        Assert.True((await users.CreateAsync(musician)).Succeeded);
        Assert.True((await users.AddToRoleAsync(musician, AccountPolicies.Musician)).Succeeded);

        var input = new NewSongSubmission(Guid.NewGuid(), "Vrtni sastav", "Jantarna svjetlost", "Am",
            "{dc_bpm: 80}\n{dc_meter: 6/8}\n{start_of_verse}\n{dc_bars: 4}\n[Am]Svjetlost u vrtu", true,
            [" Folk ", "Alternativni rok", "folk"]);
        const string path = SubmissionEndpoints.Path;
        using var invalid = await http.PostAsJsonAsync(path, input with { RightsAttested = false, ChordPro = "[Am" });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        using var invalidGenres = await http.PostAsJsonAsync(path, input with { Genres = [new string('x', 51)] });
        Assert.Equal(HttpStatusCode.BadRequest, invalidGenres.StatusCode);
        using var forged = await SendAsync(http, HttpMethod.Post, path, bearer: "invalid", body: input);
        Assert.Equal(HttpStatusCode.Unauthorized, forged.StatusCode);
        using var submitted = await http.PostAsJsonAsync(path, input);
        Assert.Equal(HttpStatusCode.OK, submitted.StatusCode);
        Assert.True(submitted.Headers.CacheControl!.NoStore);
        Assert.Equal(new SubmissionReceipt(input.Id, SubmissionStatus.Pending, null), await ReadReceiptAsync(submitted));
        using var retry = await http.PostAsJsonAsync(path, input);
        Assert.Equal(HttpStatusCode.OK, retry.StatusCode);
        using var conflicting = await http.PostAsJsonAsync(path, input with { Genres = ["Pop"] });
        Assert.Equal(HttpStatusCode.Conflict, conflicting.StatusCode);
        using var anonymousQueue = await http.GetAsync(path);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymousQueue.StatusCode);
        Assert.True(anonymousQueue.Headers.CacheControl!.NoStore);

        var playerToken = (await IssueTokensAsync(http, services, musician, mfa: false)).AccessToken;
        using var playerSubmission = await SendAsync(http, HttpMethod.Post, path, bearer: playerToken,
            body: input with { Id = Guid.NewGuid(), Title = "Jutarnji vrt" });
        Assert.Equal(HttpStatusCode.OK, playerSubmission.StatusCode);
        using var playerQueue = await SendAsync(http, HttpMethod.Get, path, bearer: playerToken);
        Assert.Equal(HttpStatusCode.Forbidden, playerQueue.StatusCode);
        using var anonymousHistory = await http.GetAsync(path + "/mine");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymousHistory.StatusCode);
        Assert.True(anonymousHistory.Headers.CacheControl!.NoStore);
        var playerCookie = await CompleteBrowserLoginAsync(http, services, musician);
        using var playerHistory = await SendAsync(http, HttpMethod.Get, path + "/mine", playerCookie);
        Assert.True(playerHistory.Headers.CacheControl!.NoStore);
        var ownSubmission = Assert.Single((await ReadSubmissionPageAsync(playerHistory)).Items);
        Assert.Equal("Jutarnji vrt", ownSubmission.Title);
        Assert.Equal(SubmissionStatus.Pending, ownSubmission.Status);
        using var missingCsrf = await SendAsync(http, HttpMethod.Post, path, playerCookie, body: input);
        Assert.Equal(HttpStatusCode.Forbidden, missingCsrf.StatusCode);

        var passwordOnly = (await IssueTokensAsync(http, services, administrator, mfa: false)).AccessToken;
        using var passwordOnlyQueue = await SendAsync(http, HttpMethod.Get, path, bearer: passwordOnly);
        Assert.Equal(HttpStatusCode.Forbidden, passwordOnlyQueue.StatusCode);
        var admin = (await IssueTokensAsync(http, services, administrator, mfa: true)).AccessToken;
        using var administratorHistory = await SendAsync(http, HttpMethod.Get, path + "/mine", bearer: admin);
        Assert.Empty((await ReadSubmissionPageAsync(administratorHistory)).Items);
        using var invalidFilter = await SendAsync(http, HttpMethod.Get, path + "?status=0", bearer: admin);
        Assert.Equal(HttpStatusCode.BadRequest, invalidFilter.StatusCode);
        using var pending = await SendAsync(http, HttpMethod.Get, path, bearer: admin);
        var page = await ReadSubmissionPageAsync(pending);
        Assert.Contains(page.Items, item => item.Id == input.Id && item.IsGuest && item.ChordPro == input.ChordPro);
        string[] genres = ["Folk", "Alternativni rok"];
        Assert.Equal(genres, Assert.Single(page.Items, item => item.Id == input.Id).Genres);
        Assert.Contains(page.Items, item => item.Title == "Jutarnji vrt" && !item.IsGuest);

        var searchUrl = $"/api/v1/search?q={Uri.EscapeDataString(input.Title)}";
        using var before = await http.GetAsync(searchUrl);
        Assert.Empty((await before.Content.ReadFromJsonAsync<SearchPage>())!.Items);
        var review = $"{path}/{input.Id}/review";
        using var unclear = await SendAsync(http, HttpMethod.Put, review, bearer: admin, body: new SubmissionReview("publish", false));
        Assert.Equal(HttpStatusCode.BadRequest, unclear.StatusCode);
        using var approval = await SendAsync(http, HttpMethod.Put, review, bearer: admin, body: new SubmissionReview("publish", true));
        Assert.Equal(HttpStatusCode.OK, approval.StatusCode);
        var published = await ReadReceiptAsync(approval);
        Assert.Equal(SubmissionStatus.Published, published.Status);
        using var repeatedReview = await SendAsync(http, HttpMethod.Put, review, bearer: admin, body: new SubmissionReview("publish", true));
        Assert.Equal(published, await ReadReceiptAsync(repeatedReview));
        var songs = await http.GetFromJsonAsync<SongPage>("/api/v1/songs");
        var publicSong = Assert.Single(songs!.Items, song => song.Id == published.SongId);
        Assert.Equal(genres, publicSong.Genres);
        var detail = await http.GetFromJsonAsync<SongSummary>($"/api/v1/songs/{publicSong.Id}");
        Assert.Equal(genres, detail!.Genres);
        var chords = await http.GetFromJsonAsync<PublicSongChords>($"/api/v1/songs/by-slug/{publicSong.ArtistSlug}/{publicSong.SongSlug}/chords");
        Assert.Equal(genres, chords!.Genres);
        var arrangements = await http.GetFromJsonAsync<PublicArrangement[]>($"/api/v1/songs/{published.SongId}/arrangements");
        Assert.Equal(input.ChordPro, Assert.Single(arrangements!).ChordPro);
        var results = await http.GetFromJsonAsync<SearchPage>(searchUrl);
        Assert.Contains(results!.Items, hit => hit.Id == published.SongId && hit.HasPublicArrangement);

        var rejectedItem = Assert.Single(page.Items, item => !item.IsGuest);
        using var rejection = await SendAsync(http, HttpMethod.Put, $"{path}/{rejectedItem.Id}/review", bearer: admin,
            body: new SubmissionReview("reject", false));
        Assert.Equal(new SubmissionReceipt(rejectedItem.Id, SubmissionStatus.Rejected, null), await ReadReceiptAsync(rejection));
        using var reviewedHistory = await SendAsync(http, HttpMethod.Get, path + "/mine", bearer: playerToken);
        var reviewed = Assert.Single((await ReadSubmissionPageAsync(reviewedHistory)).Items);
        Assert.Equal(ownSubmission.Id, reviewed.Id);
        Assert.Equal(SubmissionStatus.Rejected, reviewed.Status);
        Assert.NotNull(reviewed.ReviewedAt);

        using var publishedFilter = await SendAsync(http, HttpMethod.Get, path + "?status=published", bearer: admin);
        Assert.True(publishedFilter.Headers.CacheControl!.NoStore);
        var publishedItem = Assert.Single((await ReadSubmissionPageAsync(publishedFilter)).Items);
        Assert.Equal(published.SongId, publishedItem.SongId);
        using var rejectedFilter = await SendAsync(http, HttpMethod.Get, path + "?status=rejected", bearer: admin);
        Assert.Equal(rejectedItem.Id, Assert.Single((await ReadSubmissionPageAsync(rejectedFilter)).Items).Id);
        using var emptiedQueue = await SendAsync(http, HttpMethod.Get, path, bearer: admin);
        Assert.Empty((await ReadSubmissionPageAsync(emptiedQueue)).Items);

        var after = await http.GetFromJsonAsync<SongPage>("/api/v1/songs");
        Assert.DoesNotContain(after!.Items, song => song.Title == rejectedItem.Title);
    }

    [Fact]
    public async Task PrivateDraftsCanBeResumedAndSubmittedOnceByTheirOwner()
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
        await IdentityProvisioning.ConfigureAsync(services, services.GetRequiredService<IdentitySettings>(), development: true);
        var users = services.GetRequiredService<UserManager<AccountUser>>();
        var owner = new AccountUser { UserName = "author@example.invalid", Email = "author@example.invalid", EmailConfirmed = true };
        var reviewer = new AccountUser { UserName = "reviewer@example.invalid", Email = "reviewer@example.invalid", EmailConfirmed = true };
        Assert.True((await users.CreateAsync(owner)).Succeeded);
        Assert.True((await users.AddToRoleAsync(owner, AccountPolicies.Musician)).Succeeded);
        Assert.True((await users.CreateAsync(reviewer)).Succeeded);
        Assert.True((await users.AddToRolesAsync(reviewer, [AccountPolicies.Musician, AccountPolicies.Administrator])).Succeeded);
        Assert.True((await users.SetTwoFactorEnabledAsync(reviewer, true)).Succeeded);
        var reviewerToken = (await IssueTokensAsync(http, services, reviewer, mfa: true)).AccessToken;
        var cookie = await CompleteBrowserLoginAsync(http, services, owner);
        using var csrf = await SendAsync(http, HttpMethod.Get, "/api/v1/session/csrf", cookie);
        csrf.EnsureSuccessStatusCode();
        var cookies = $"{cookie}; {Assert.Single(csrf.Headers.GetValues("Set-Cookie")).Split(';')[0]}";
        var csrfToken = (await csrf.Content.ReadFromJsonAsync<CsrfToken>())!.Token;

        const string drafts = SubmissionEndpoints.Path + "/mine/drafts";
        var draftUrl = $"{drafts}/{Guid.NewGuid()}";
        var submitUrl = draftUrl + "/submit";
        var initial = new SongDraftUpdate(0, "Baštenski sastav", "", "", "Refren u nastajanju", ["Folk", "Rok"]);
        using var anonymous = await http.GetAsync(drafts);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        using var noCsrf = await SendAsync(http, HttpMethod.Put, draftUrl, cookie, body: initial);
        Assert.Equal(HttpStatusCode.Forbidden, noCsrf.StatusCode);
        using var saved = await SendAsync(http, HttpMethod.Put, draftUrl, cookies, csrfToken, body: initial);
        saved.EnsureSuccessStatusCode();
        Assert.True(saved.Headers.CacheControl!.NoStore);
        var first = (await saved.Content.ReadFromJsonAsync<SongDraftDetails>())!;
        Assert.Equal(1, first.Version);
        using var savedAgain = await SendAsync(http, HttpMethod.Put, draftUrl, cookies, csrfToken, body: initial);
        var replay = (await savedAgain.Content.ReadFromJsonAsync<SongDraftDetails>())!;
        Assert.Equal(initial.Genres, first.Genres);
        Assert.Equal(first.Genres, replay.Genres);
        Assert.Equal(first with { UpdatedAt = replay.UpdatedAt, Genres = replay.Genres }, replay);
        Assert.InRange((first.UpdatedAt - replay.UpdatedAt).Duration(), TimeSpan.Zero, TimeSpan.FromMicroseconds(1));

        using var foreignList = await SendAsync(http, HttpMethod.Get, drafts, bearer: reviewerToken);
        Assert.Empty((await foreignList.Content.ReadFromJsonAsync<SongDraftPage>())!.Items);
        using var foreignRead = await SendAsync(http, HttpMethod.Get, draftUrl, bearer: reviewerToken);
        Assert.Equal(HttpStatusCode.NotFound, foreignRead.StatusCode);
        using var foreignWrite = await SendAsync(http, HttpMethod.Put, draftUrl, bearer: reviewerToken, body: initial);
        Assert.Equal(HttpStatusCode.NotFound, foreignWrite.StatusCode);
        using var privateQueue = await SendAsync(http, HttpMethod.Get, SubmissionEndpoints.Path, bearer: reviewerToken);
        Assert.Empty((await ReadSubmissionPageAsync(privateQueue)).Items);
        using var mine = await SendAsync(http, HttpMethod.Get, drafts, cookie);
        Assert.Equal(first.Id, Assert.Single((await mine.Content.ReadFromJsonAsync<SongDraftPage>())!.Items).Id);
        using var resumed = await SendAsync(http, HttpMethod.Get, draftUrl, cookie);
        var resumedDraft = (await resumed.Content.ReadFromJsonAsync<SongDraftDetails>())!;
        Assert.Equal(replay.Genres, resumedDraft.Genres);
        Assert.Equal(replay with { Genres = resumedDraft.Genres }, resumedDraft);
        using var invalidSubmission = await SendAsync(http, HttpMethod.Post, submitUrl, cookies, csrfToken,
            body: new SongDraftSubmission(initial with { Version = first.Version }, false));
        Assert.Equal(HttpStatusCode.BadRequest, invalidSubmission.StatusCode);

        var complete = new SongDraftUpdate(first.Version, initial.Artist, "Boje vrta", "Am", "[Am]Svjetlost u vrtu");
        using var edited = await SendAsync(http, HttpMethod.Put, draftUrl, cookies, csrfToken, body: complete);
        edited.EnsureSuccessStatusCode();
        var current = (await edited.Content.ReadFromJsonAsync<SongDraftDetails>())!;
        Assert.Equal(2, current.Version);
        Assert.Equal(initial.Genres, current.Genres);
        using var stale = await SendAsync(http, HttpMethod.Post, submitUrl, cookies, csrfToken,
            body: new SongDraftSubmission(complete, true));
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        var submission = new SongDraftSubmission(complete with { Version = current.Version, ChordPro = "{dc_duration: 120}\n[Am]Tišina u vrtu" }, true);
        using var foreignSubmit = await SendAsync(http, HttpMethod.Post, submitUrl, bearer: reviewerToken, body: submission);
        Assert.Equal(HttpStatusCode.NotFound, foreignSubmit.StatusCode);
        var requests = await Task.WhenAll(
            SendAsync(http, HttpMethod.Post, submitUrl, cookies, csrfToken, body: submission),
            SendAsync(http, HttpMethod.Post, submitUrl, cookies, csrfToken, body: submission));
        SubmissionReceipt receipt;
        using (var firstSubmit = requests[0])
        using (var secondSubmit = requests[1])
        {
            firstSubmit.EnsureSuccessStatusCode();
            secondSubmit.EnsureSuccessStatusCode();
            receipt = await ReadReceiptAsync(firstSubmit);
            Assert.Equal(SubmissionStatus.Pending, receipt.Status);
            Assert.Equal(receipt, await ReadReceiptAsync(secondSubmit));
        }

        using var consumed = await SendAsync(http, HttpMethod.Get, draftUrl, cookie);
        Assert.Equal(HttpStatusCode.NotFound, consumed.StatusCode);
        using var draftsAfter = await SendAsync(http, HttpMethod.Get, drafts, cookie);
        Assert.Empty((await draftsAfter.Content.ReadFromJsonAsync<SongDraftPage>())!.Items);
        using var queue = await SendAsync(http, HttpMethod.Get, SubmissionEndpoints.Path, bearer: reviewerToken);
        var queued = Assert.Single((await ReadSubmissionPageAsync(queue)).Items);
        Assert.Equal(receipt.Id, queued.Id);
        Assert.Equal(submission.Draft.ChordPro, queued.ChordPro);
        Assert.Equal(initial.Genres, queued.Genres);
        using var history = await SendAsync(http, HttpMethod.Get, SubmissionEndpoints.Path + "/mine", cookie);
        Assert.Equal(receipt.Id, Assert.Single((await ReadSubmissionPageAsync(history)).Items).Id);
        var catalog = await http.GetFromJsonAsync<SongPage>("/api/v1/songs");
        Assert.DoesNotContain(catalog!.Items, item => item.Title == current.Title);
    }

    private static readonly JsonSerializerOptions SubmissionJson = new(JsonSerializerDefaults.Web)
    {
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() }
    };

    private static async Task<SubmissionReceipt> ReadReceiptAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<SubmissionReceipt>(SubmissionJson))!;

    private static async Task<SubmissionPage> ReadSubmissionPageAsync(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<SubmissionPage>(SubmissionJson))!;
    }

    [Fact]
    public async Task AdministratorCanCompletePasswordAndAuthenticatorSignInThroughTheHostedPages()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        var settings = NewSettings();
        settings["Identity:AdministratorEmail"] = "operator@example.invalid";
        await using var api = new CatalogApiFactory(database.Database.GetConnectionString()!, settings);
        using var http = api.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false
        });
        await using var scope = api.Services.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var identity = services.GetRequiredService<IdentitySettings>();
        await IdentityProvisioning.ConfigureAsync(services, identity, development: true);
        var users = services.GetRequiredService<UserManager<AccountUser>>();
        var user = new AccountUser { Email = identity.AdministratorEmail, UserName = identity.AdministratorEmail, EmailConfirmed = true };
        var password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)) + "a!";
        Assert.True((await users.CreateAsync(user, password)).Succeeded);
        await Assert.ThrowsAsync<InvalidOperationException>(() => IdentityProvisioning.GrantAdministratorAsync(services, identity));
        Assert.True((await users.ResetAuthenticatorKeyAsync(user)).Succeeded);
        Assert.True((await users.SetTwoFactorEnabledAsync(user, true)).Succeeded);
        await IdentityProvisioning.GrantAdministratorAsync(services, identity);

        using var challenge = await http.GetAsync("/session/login");
        using var authorize = await http.GetAsync(challenge.Headers.Location!);
        using var login = await SubmitIdentityFormAsync(http, authorize.Headers.Location!.PathAndQuery,
            new() { ["Input.Email"] = user.Email!, ["Input.Password"] = password });
        var codePage = login.Headers.Location!.OriginalString;
        Assert.Contains("/Account/LoginWith2fa", codePage);
        Assert.DoesNotContain("Remember this browser", await http.GetStringAsync(codePage));
        using var secondFactor = await SubmitIdentityFormAsync(http, codePage,
            new() { ["Code"] = AuthenticatorCode((await users.GetAuthenticatorKeyAsync(user))!), ["RememberMachine"] = "true" });
        Assert.Equal(HttpStatusCode.Redirect, secondFactor.StatusCode);
        Assert.DoesNotContain(secondFactor.Headers.GetValues("Set-Cookie"), header => header.StartsWith(".AspNetCore.Identity.TwoFactorRememberMe="));
        using var code = await http.GetAsync(secondFactor.Headers.Location!);
        using var callback = await http.GetAsync(code.Headers.Location!);
        Assert.Equal("https://web.localhost/racun", callback.Headers.Location?.AbsoluteUri);
        var profile = await http.GetFromJsonAsync<AccountProfile>("/api/v1/users/me");
        Assert.Contains(AccountPolicies.SystemAdministrator, profile!.Roles);
        using var queue = await http.GetAsync(SubmissionEndpoints.Path);
        Assert.Equal(HttpStatusCode.OK, queue.StatusCode);
    }

    private static string AuthenticatorCode(string base32)
    {
        const string alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        var key = new List<byte>();
        var window = 0;
        var bits = 0;
        foreach (var character in base32)
        {
            window = (window << 5) | alphabet.IndexOf(character);
            bits += 5;
            if (bits < 8) continue;
            bits -= 8;
            key.Add((byte)(window >> bits));
        }
        Span<byte> counter = stackalloc byte[8];
        BinaryPrimitives.WriteInt64BigEndian(counter, DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30);
        var digest = HMACSHA1.HashData(key.ToArray(), counter);
        var value = BinaryPrimitives.ReadInt32BigEndian(digest.AsSpan(digest[^1] & 15)) & int.MaxValue;
        return (value % 1_000_000).ToString("D6", CultureInfo.InvariantCulture);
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
        const string forgot = "/Identity/Account/ForgotPassword";
        const string resetPath = "/Identity/Account/ResetPassword";
        Assert.Contains($"href=\"{forgot}\"", await http.GetStringAsync("/Identity/Account/Login"));
        using var register = await SubmitIdentityFormAsync(http, "/Identity/Account/Register", new()
        {
            ["Input.Email"] = email, ["Input.Password"] = password, ["Input.ConfirmPassword"] = password,
            ["Input.Role"] = AccountPolicies.Administrator
        });
        Assert.Equal(HttpStatusCode.Redirect, register.StatusCode);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<AccountUser>>();
            var registered = (await users.FindByEmailAsync(email))!;
            Assert.False(await users.IsEmailConfirmedAsync(registered));
            Assert.Equal([AccountPolicies.Musician], await users.GetRolesAsync(registered));
        }

        var credentials = new Dictionary<string, string> { ["Input.Email"] = email, ["Input.Password"] = password };
        using var premature = await SubmitIdentityFormAsync(http, "/Identity/Account/Login", credentials);
        Assert.Equal(HttpStatusCode.OK, premature.StatusCode);
        Assert.Contains("Unable to sign in", await premature.Content.ReadAsStringAsync());
        using var confirmation = await http.GetAsync(await mail.NextLinkAsync("ConfirmEmail", email));
        Assert.Equal(HttpStatusCode.OK, confirmation.StatusCode);
        using var login = await SubmitIdentityFormAsync(http, "/Identity/Account/Login?returnUrl=https%3A%2F%2Fexample.invalid", credentials);
        Assert.Equal(HttpStatusCode.Redirect, login.StatusCode);
        Assert.Equal("/session/login", login.Headers.Location?.OriginalString);

        using var sessionHttp = api.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false, HandleCookies = false
        });
        string browserCookie;
        (string AccessToken, string IdToken, string RefreshToken) nativeTokens;
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var services = scope.ServiceProvider;
            await IdentityProvisioning.ConfigureAsync(services, services.GetRequiredService<IdentitySettings>(), development: true);
            var users = services.GetRequiredService<UserManager<AccountUser>>();
            var unconfirmed = new AccountUser { Email = "pending@example.invalid", UserName = "pending@example.invalid" };
            var other = new AccountUser { Email = "other@example.invalid", UserName = "other@example.invalid", EmailConfirmed = true };
            Assert.True((await users.CreateAsync(unconfirmed)).Succeeded);
            Assert.True((await users.CreateAsync(other, password)).Succeeded);
            var user = (await users.FindByEmailAsync(email))!;
            browserCookie = await CompleteBrowserLoginAsync(sessionHttp, services, user);
            nativeTokens = await IssueTokensAsync(sessionHttp, services, user, mfa: false);
            Assert.Equal(TimeSpan.FromMinutes(30), services.GetRequiredService<IOptions<PasswordResetTokenOptions>>().Value.TokenLifespan);
        }

        using var unprotected = await http.PostAsync(forgot, new FormUrlEncodedContent(new Dictionary<string, string> { ["Input.Email"] = email }));
        Assert.Equal(HttpStatusCode.BadRequest, unprotected.StatusCode);
        using var unknown = await SubmitIdentityFormAsync(http, forgot, new() { ["Input.Email"] = "unknown@example.invalid" });
        using var unconfirmedRequest = await SubmitIdentityFormAsync(http, forgot, new() { ["Input.Email"] = "pending@example.invalid" });
        using var recoveryRequest = new HttpRequestMessage(HttpMethod.Post, forgot);
        recoveryRequest.Headers.Host = "other-origin.example.invalid";
        recoveryRequest.Content = new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["Input.Email"] = email,
            ["__RequestVerificationToken"] = HiddenValue(await http.GetStringAsync(forgot), "__RequestVerificationToken")
        });
        using var request = await http.SendAsync(recoveryRequest);
        Assert.Equal(HttpStatusCode.Redirect, request.StatusCode);
        Assert.Equal(HttpStatusCode.Redirect, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.Redirect, unconfirmedRequest.StatusCode);
        Assert.Equal(request.Headers.Location, unknown.Headers.Location);
        Assert.Equal(request.Headers.Location, unconfirmedRequest.Headers.Location);
        Assert.Contains("If there’s a confirmed account", await http.GetStringAsync(request.Headers.Location));
        var resetLink = await mail.NextLinkAsync("ResetPassword", email);
        Assert.DoesNotContain(email, resetLink);
        using var resetPage = await http.GetAsync(resetLink);
        Assert.True(resetPage.Headers.CacheControl!.NoStore);
        Assert.Equal("no-referrer", Assert.Single(resetPage.Headers.GetValues("Referrer-Policy")));
        var page = await resetPage.Content.ReadAsStringAsync();
        Assert.Contains($"action=\"{resetPath}\"", page);
        var resetFields = new Dictionary<string, string>
        {
            ["Input.Email"] = "other@example.invalid", ["Input.Code"] = HiddenValue(page, "Input.Code"),
            ["__RequestVerificationToken"] = HiddenValue(page, "__RequestVerificationToken"),
            ["Input.Password"] = resetPassword, ["Input.ConfirmPassword"] = resetPassword
        };
        using var wrongAccount = await http.PostAsync(resetPath, new FormUrlEncodedContent(resetFields));
        Assert.Contains("invalid or has expired", await wrongAccount.Content.ReadAsStringAsync());
        resetFields["Input.Email"] = email;
        resetFields["Input.ConfirmPassword"] = password;
        using var unmatched = await http.PostAsync(resetPath, new FormUrlEncodedContent(resetFields));
        Assert.Equal(HttpStatusCode.OK, unmatched.StatusCode);
        resetFields["Input.ConfirmPassword"] = resetPassword;
        using var reset = await http.PostAsync(resetPath, new FormUrlEncodedContent(resetFields));
        Assert.Equal(HttpStatusCode.Redirect, reset.StatusCode);
        Assert.Equal("/Identity/Account/ResetPasswordConfirmation", reset.Headers.Location?.OriginalString);
        Assert.Contains("Your password has been reset", await http.GetStringAsync(reset.Headers.Location));
        using var replay = await http.PostAsync(resetPath, new FormUrlEncodedContent(resetFields));
        Assert.Contains("invalid or has expired", await replay.Content.ReadAsStringAsync());
        using var revokedBrowser = await SendAsync(sessionHttp, HttpMethod.Get, "/api/v1/users/me", browserCookie);
        Assert.Equal(HttpStatusCode.Forbidden, revokedBrowser.StatusCode);
        using var revokedBearer = await SendAsync(sessionHttp, HttpMethod.Get, "/api/v1/users/me", bearer: nativeTokens.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, revokedBearer.StatusCode);
        using var revokedRefresh = await sessionHttp.PostAsync("/connect/token", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["grant_type"] = "refresh_token", ["client_id"] = IdentitySetup.NativeClient, ["refresh_token"] = nativeTokens.RefreshToken
        }));
        Assert.Equal(HttpStatusCode.BadRequest, revokedRefresh.StatusCode);

        using var oldLogin = await SubmitIdentityFormAsync(http, "/Identity/Account/Login", credentials);
        Assert.Equal(HttpStatusCode.OK, oldLogin.StatusCode);
        Assert.Contains("Unable to sign in", await oldLogin.Content.ReadAsStringAsync());
        credentials["Input.Password"] = resetPassword;
        using var newLogin = await SubmitIdentityFormAsync(http, "/Identity/Account/Login", credentials);
        Assert.Equal(HttpStatusCode.Redirect, newLogin.StatusCode);
        Assert.Equal("/session/login", newLogin.Headers.Location?.OriginalString);

        await using var check = api.Services.CreateAsyncScope();
        var manager = check.ServiceProvider.GetRequiredService<UserManager<AccountUser>>();
        var account = (await manager.FindByEmailAsync(email))!;
        Assert.True(await manager.IsEmailConfirmedAsync(account));
        Assert.True(await manager.CheckPasswordAsync(account, resetPassword));
        Assert.False(await manager.CheckPasswordAsync(account, password));
    }

    [Fact]
    public async Task AnExpiredPasswordResetLinkCannotChangeTheAccountPassword()
    {
        await using var database = await postgres.CreateEmptyDatabaseAsync();
        await database.Database.MigrateAsync();
        var settings = NewSettings();
        settings["Identity:Smtp:Host"] = "mail.example.invalid";
        settings["Identity:Smtp:From"] = "account@example.invalid";
        var mail = new TestEmailSender();
        await using var api = new CatalogApiFactory(database.Database.GetConnectionString()!, settings, services =>
        {
            services.AddSingleton<IEmailSender>(mail);
            services.Configure<PasswordResetTokenOptions>(options => options.TokenLifespan = TimeSpan.FromSeconds(-1));
        });
        using var http = api.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });
        const string email = "expired@example.invalid";
        await using var scope = api.Services.CreateAsyncScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<AccountUser>>();
        var account = new AccountUser { Email = email, UserName = email, EmailConfirmed = true };
        Assert.True((await users.CreateAsync(account)).Succeeded);

        using var request = await SubmitIdentityFormAsync(http, "/Identity/Account/ForgotPassword", new() { ["Input.Email"] = email });
        Assert.Equal(HttpStatusCode.Redirect, request.StatusCode);
        var link = await mail.NextLinkAsync("ResetPassword", email);
        var html = await http.GetStringAsync(link);
        var password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)) + "a!";
        using var reset = await http.PostAsync("/Identity/Account/ResetPassword", new FormUrlEncodedContent(new Dictionary<string, string>
        {
            ["Input.Email"] = email, ["Input.Code"] = HiddenValue(html, "Input.Code"),
            ["__RequestVerificationToken"] = HiddenValue(html, "__RequestVerificationToken"),
            ["Input.Password"] = password, ["Input.ConfirmPassword"] = password
        }));
        Assert.Equal(HttpStatusCode.OK, reset.StatusCode);
        Assert.Contains("invalid or has expired", await reset.Content.ReadAsStringAsync());
        Assert.False(await users.CheckPasswordAsync((await users.FindByEmailAsync(email))!, password));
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
        private readonly Channel<(string Recipient, string Content)> messages = Channel.CreateUnbounded<(string, string)>();

        public Task SendEmailAsync(string email, string subject, string htmlMessage) =>
            messages.Writer.WriteAsync((email, htmlMessage)).AsTask();

        internal async Task<string> NextLinkAsync(string expectedPage, string recipient)
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            var message = await messages.Reader.ReadAsync(timeout.Token);
            Assert.Equal(recipient, message.Recipient);
            var href = Regex.Match(message.Content, "href=['\"]([^'\"]+)['\"]");
            Assert.True(href.Success, "Expected a link in the Identity email.");
            var uri = new Uri(WebUtility.HtmlDecode(href.Groups[1].Value));
            Assert.Equal("localhost", uri.Host);
            Assert.Equal(Uri.UriSchemeHttps, uri.Scheme);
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
        Assert.Equal("https://web.localhost/racun", callback.Headers.Location?.AbsoluteUri);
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
