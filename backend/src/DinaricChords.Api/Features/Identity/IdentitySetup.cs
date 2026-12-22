using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Threading.RateLimiting;
using DinaricChords.Api.Features.Catalog;
using DinaricChords.Identity;
using DinaricChords.Infrastructure.Persistence;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.IdentityModel.Tokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Npgsql;
using OpenIddict.Abstractions;
using OpenIddict.Validation.AspNetCore;

namespace DinaricChords.Api.Features.Identity;

internal static class IdentitySetup
{
    internal const string Browser = "DinaricChords.Browser";
    internal const string WebOidc = "DinaricChords.Oidc";
    internal const string ApiSession = "DinaricChords.ApiSession";
    internal const string WebClient = "dinaricchords-web";
    internal const string NativeClient = "dinaricchords-native";
    internal const string ApiAudience = "dinaricchords-api";
    internal const string BrowserCors = "identity-web";

    internal static void ConfigureLocalExpoIdentity(this WebApplicationBuilder builder, string connectionString)
    {
        if (!builder.Environment.IsDevelopment())
        {
            throw new InvalidOperationException("Identity:LocalExpo requires the Development environment.");
        }

        var databaseHost = new NpgsqlConnectionStringBuilder(connectionString).Host;
        if (!string.Equals(databaseHost, "localhost", StringComparison.OrdinalIgnoreCase)
            && !(IPAddress.TryParse(databaseHost, out var address) && IPAddress.IsLoopback(address)))
        {
            throw new InvalidOperationException("Identity:LocalExpo requires a loopback PostgreSQL host.");
        }

        var config = builder.Configuration;
        var localState = Path.GetFullPath("../../../infrastructure/.local", builder.Environment.ContentRootPath);
        config["Identity:Enabled"] = "true";
        config["Identity:RegistrationEnabled"] = "true";
        config["Identity:WebOrigin"] ??= "http://localhost:8081";
        config["Identity:Issuer"] ??= config["Identity:WebOrigin"];
        config["Catalog:WebOrigin"] ??= config["Identity:WebOrigin"];
        config["Identity:KeyDirectory"] ??= Path.Combine(localState, "account-keys");
        config["Identity:WebClientSecret"] ??= Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        config["Identity:NativeRedirectUri"] ??= "dinaricchords://oauth/callback";
        config["Identity:NativeLogoutUri"] ??= "dinaricchords://oauth/logout";
        config["Identity:Smtp:From"] ??= "account@dinaricchords.invalid";
        config["Identity:Smtp:PickupDirectory"] ??= Path.Combine(localState, "account-mail");
        config["Logging:EventLog:LogLevel:Default"] ??= "None";
    }

    internal static IdentitySettings AddAccountIdentity(this WebApplicationBuilder builder)
    {
        var settings = builder.Configuration.GetSection("Identity").Get<IdentitySettings>() ?? new();
        var services = builder.Services;
        var development = builder.Environment.IsDevelopment();
        services.AddSingleton(settings);
        services.AddDefaultIdentity<AccountUser>(options =>
        {
            options.SignIn.RequireConfirmedAccount = true;
            options.User.RequireUniqueEmail = true;
            options.Password.RequiredLength = 12;
            options.Tokens.PasswordResetTokenProvider = PasswordResetTokens.ProviderName;
            options.Lockout.MaxFailedAccessAttempts = 5;
        }).AddRoles<IdentityRole<Guid>>().AddEntityFrameworkStores<DinaricChordsDbContext>()
            .AddSignInManager<AccountSignInManager>()
            .AddTokenProvider<PasswordResetTokens>(PasswordResetTokens.ProviderName);
        services.AddOptions<PasswordResetTokenOptions>();
        services.ConfigureApplicationCookie(options =>
        {
            options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            options.Events.OnSigningOut = async context =>
            {
                if (context.Request.Path.StartsWithSegments("/Identity/Account/Logout"))
                {
                    var browser = await context.HttpContext.AuthenticateAsync(Browser);
                    if (browser.Principal is { } principal)
                    {
                        await context.HttpContext.RequestServices.GetRequiredService<AccountSessions>()
                            .RevokeAsync(principal, context.HttpContext.RequestAborted);
                    }
                    await context.HttpContext.SignOutAsync(Browser);
                }
            };
        });
        services.Configure<SecurityStampValidatorOptions>(options =>
        {
            options.ValidationInterval = TimeSpan.FromMinutes(1);
            options.OnRefreshingPrincipal = context =>
            {
                if (context.CurrentPrincipal?.HasClaim("amr", "mfa") == true
                    && context.NewPrincipal?.Identity is System.Security.Claims.ClaimsIdentity identity)
                {
                    identity.AddClaim(new System.Security.Claims.Claim("amr", "mfa"));
                }
                return Task.CompletedTask;
            };
        });
        services.AddScoped<AccountSessions>();
        services.AddScoped<IAuthorizationHandler, ActiveAccountHandler>();
        services.AddAuthorization(options =>
        {
            options.AddPolicy(AccountPolicies.Registered, policy => AccountPolicy(policy));
            options.AddPolicy(AccountPolicies.Musician, policy => AccountPolicy(policy, AccountPolicies.Musician));
            options.AddPolicy(AccountPolicies.Contributor, policy => AccountPolicy(policy, AccountPolicies.Contributor));
            options.AddPolicy(AccountPolicies.Moderator, policy => AccountPolicy(policy, AccountPolicies.Moderator));
            options.AddPolicy(AccountPolicies.Administrator, policy => AccountPolicy(policy, AccountPolicies.Administrator, requireMfa: true));
        });

        var authentication = services.AddAuthentication()
            .AddCookie(Browser, options =>
            {
                options.Cookie.Name = "__Host-dc-web";
                options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
                options.Cookie.HttpOnly = true;
                options.Cookie.SameSite = SameSiteMode.Lax;
                options.ExpireTimeSpan = TimeSpan.FromHours(8);
                options.SlidingExpiration = false;
                options.Events.OnValidatePrincipal = context =>
                {
                    if (!settings.Enabled) context.RejectPrincipal();
                    return Task.CompletedTask;
                };
                options.Events.OnRedirectToLogin = context => { context.Response.StatusCode = 401; return Task.CompletedTask; };
                options.Events.OnRedirectToAccessDenied = context => { context.Response.StatusCode = 403; return Task.CompletedTask; };
            })
            .AddPolicyScheme(ApiSession, null, options => options.ForwardDefaultSelector = context =>
                settings.Enabled && context.Request.Headers.ContainsKey("Authorization")
                    ? OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme : Browser);

        services.AddAntiforgery(options =>
        {
            options.HeaderName = "X-CSRF-TOKEN";
            options.Cookie.Name = "__Host-dc-csrf";
            options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
            options.Cookie.HttpOnly = true;
        });
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = 429;
            options.AddPolicy(SubmissionEndpoints.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ =>
                    new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(10) }));
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
            {
                var path = context.Request.Path;
                return path.StartsWithSegments("/Identity") || path.StartsWithSegments("/connect") || path.StartsWithSegments("/session")
                    ? RateLimitPartition.GetFixedWindowLimiter(context.Connection.RemoteIpAddress?.ToString() ?? "unknown", _ =>
                        new FixedWindowRateLimiterOptions { PermitLimit = 40, Window = TimeSpan.FromMinutes(1) })
                    : RateLimitPartition.GetNoLimiter("public");
            });
        });
        services.AddOpenIddict().AddCore(options => options.UseEntityFrameworkCore().UseDbContext<DinaricChordsDbContext>()
            .ReplaceDefaultEntities<Guid>());

        if (!settings.Enabled)
        {
            return settings;
        }

        var issuer = settings.IssuerUri(development);
        var frontend = settings.FrontendUri(development);
        if (development && issuer.Scheme == Uri.UriSchemeHttp && frontend.IsLoopback)
        {
            // ASP.NET Core requires HTTPS on the request when the antiforgery cookie policy is Always.
            services.Configure<AntiforgeryOptions>(options =>
            {
                options.Cookie.Name = "dc-dev-csrf";
                options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
            });
        }
        if (string.IsNullOrWhiteSpace(settings.WebClientSecret) || settings.WebClientSecret.Length < 32)
        {
            throw new InvalidOperationException("Set Identity:WebClientSecret to a secret of at least 32 characters.");
        }
        if (settings.Smtp.UsesPickupDirectory && !(development && issuer.IsLoopback && frontend.IsLoopback))
        {
            throw new InvalidOperationException("Identity:Smtp:PickupDirectory is only available for loopback development.");
        }
        if (settings.RegistrationEnabled && !settings.Smtp.IsConfigured)
        {
            throw new InvalidOperationException("Configure Identity:Smtp before enabling registration.");
        }
        if (settings.Smtp.IsConfigured)
        {
            services.AddTransient<IEmailSender, SmtpAccountEmail>();
            services.AddSingleton<PasswordResetMail>();
            services.AddHostedService(provider => provider.GetRequiredService<PasswordResetMail>());
        }

        services.AddCors(options => options.AddPolicy(BrowserCors, policy => policy
            .WithOrigins(frontend.GetLeftPart(UriPartial.Authority)).AllowCredentials()
            .WithMethods("GET", "PUT", "POST").WithHeaders("Authorization", "Content-Type", "X-CSRF-TOKEN")));
        authentication.AddOpenIdConnect(WebOidc, options =>
        {
            options.Authority = issuer.AbsoluteUri;
            options.ClientId = WebClient;
            options.ClientSecret = settings.WebClientSecret;
            options.ResponseType = "code";
            options.ResponseMode = OpenIdConnectResponseMode.Query;
            options.UsePkce = true;
            options.SignInScheme = Browser;
            options.CallbackPath = "/signin-dinaricchords";
            options.RequireHttpsMetadata = issuer.Scheme == Uri.UriSchemeHttps;
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters { NameClaimType = "name", RoleClaimType = "role" };
            options.Scope.Clear();
            options.Scope.Add(OpenIddictConstants.Scopes.OpenId);
            options.Events.OnRedirectToIdentityProvider = context =>
            {
                context.ProtocolMessage.RedirectUri = new Uri(issuer, options.CallbackPath.Value).AbsoluteUri;
                return Task.CompletedTask;
            };
        });

        var keys = services.AddDataProtection().SetApplicationName("DinaricChords");
        if (!string.IsNullOrEmpty(settings.KeyDirectory))
        {
            keys.PersistKeysToFileSystem(new DirectoryInfo(settings.KeyDirectory));
        }
        else if (!development)
        {
            throw new InvalidOperationException("Set Identity:KeyDirectory to a persistent, writable directory.");
        }

        services.AddOpenIddict().AddServer(options =>
        {
            options.SetIssuer(issuer)
                .SetAuthorizationEndpointUris("/connect/authorize").SetTokenEndpointUris("/connect/token")
                .SetEndSessionEndpointUris("/connect/logout").SetRevocationEndpointUris("/connect/revocation")
                .AllowAuthorizationCodeFlow().AllowRefreshTokenFlow().RequireProofKeyForCodeExchange()
                .DisableAccessTokenEncryption()
                .UseReferenceRefreshTokens()
                .SetAccessTokenLifetime(TimeSpan.FromMinutes(15)).SetRefreshTokenLifetime(TimeSpan.FromDays(14));
            var server = options.UseAspNetCore().EnableAuthorizationEndpointPassthrough()
                .EnableTokenEndpointPassthrough().EnableEndSessionEndpointPassthrough();
            if (issuer.Scheme == Uri.UriSchemeHttp)
            {
                server.DisableTransportSecurityRequirement();
            }

            if (development && settings.SigningCertificatePath is null && settings.EncryptionCertificatePath is null)
            {
                options.AddEphemeralSigningKey().AddEphemeralEncryptionKey();
            }
            else
            {
                var signing = LoadCertificate(settings.SigningCertificatePath, settings, "SigningCertificatePath");
                var encryption = LoadCertificate(settings.EncryptionCertificatePath, settings, "EncryptionCertificatePath");
                options.AddSigningCertificate(signing).AddEncryptionCertificate(encryption);
                keys.ProtectKeysWithCertificate(encryption);
                if (settings.PreviousSigningCertificatePath is { } previousSigning)
                {
                    options.AddSigningCertificate(LoadCertificate(previousSigning, settings, "PreviousSigningCertificatePath"));
                }
                if (settings.PreviousEncryptionCertificatePath is { } previousEncryption)
                {
                    var previous = LoadCertificate(previousEncryption, settings, "PreviousEncryptionCertificatePath");
                    options.AddEncryptionCertificate(previous);
                    keys.UnprotectKeysWithAnyCertificate(encryption, previous);
                }
            }
        }).AddValidation(options =>
        {
            options.UseLocalServer();
            options.AddAudiences(ApiAudience);
            options.EnableTokenEntryValidation();
            options.EnableAuthorizationEntryValidation();
            options.UseAspNetCore();
        });

        return settings;
    }

    private static AuthorizationPolicyBuilder AccountPolicy(AuthorizationPolicyBuilder policy, string? role = null, bool requireMfa = false) => policy
        .AddAuthenticationSchemes(ApiSession).RequireAuthenticatedUser().AddRequirements(new ActiveAccountRequirement(role, requireMfa));

    private static X509Certificate2 LoadCertificate(string? path, IdentitySettings settings, string name) =>
        X509CertificateLoader.LoadPkcs12FromFile(path ?? throw new InvalidOperationException($"Set Identity:{name}."),
            settings.CertificatePassword, X509KeyStorageFlags.EphemeralKeySet);
}
