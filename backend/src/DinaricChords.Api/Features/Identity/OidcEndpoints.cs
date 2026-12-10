using System.Security.Claims;
using DinaricChords.Identity;
using Microsoft.AspNetCore;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http.Extensions;
using Microsoft.AspNetCore.Identity;
using OpenIddict.Abstractions;
using OpenIddict.Server.AspNetCore;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace DinaricChords.Api.Features.Identity;

internal static class OidcEndpoints
{
    private const string Server = OpenIddictServerAspNetCoreDefaults.AuthenticationScheme;

    internal static void MapOidcEndpoints(this WebApplication app, IdentitySettings settings)
    {
        var group = app.MapGroup("").ExcludeFromDescription();
        group.MapGet("/connect/authorize", AuthorizeAsync);
        group.MapPost("/connect/token", ExchangeAsync);
        group.MapMethods("/connect/logout", ["GET", "POST"], NativeLogoutAsync);
        group.MapGet("/session/login", () => Results.Challenge(new AuthenticationProperties
        {
            RedirectUri = new Uri(settings.FrontendUri(app.Environment.IsDevelopment()), "/racun").AbsoluteUri
        }, [IdentitySetup.WebOidc]));
    }

    private static async Task<IResult> AuthorizeAsync(HttpContext context, UserManager<AccountUser> users,
        IOpenIddictApplicationManager applications, IOpenIddictAuthorizationManager authorizations,
        CancellationToken cancellationToken)
    {
        var request = context.GetOpenIddictServerRequest()!;
        var login = await context.AuthenticateAsync(IdentityConstants.ApplicationScheme);
        var user = login.Principal is { } principal ? await users.GetUserAsync(principal) : null;
        if (user is null || !await users.IsEmailConfirmedAsync(user) || await users.IsLockedOutAsync(user))
        {
            if (request.HasPromptValue("none"))
            {
                return Error(Errors.LoginRequired);
            }

            return Results.Challenge(new AuthenticationProperties
            {
                RedirectUri = UriHelper.BuildRelative(context.Request.PathBase, context.Request.Path, context.Request.QueryString)
            }, [IdentityConstants.ApplicationScheme]);
        }

        var stamp = login.Principal!.FindFirstValue(new ClaimsIdentityOptions().SecurityStampClaimType);
        if (stamp != user.SecurityStamp)
        {
            await context.SignOutAsync(IdentityConstants.ApplicationScheme);
            return Error(Errors.LoginRequired);
        }

        var confirmedMfa = login.Principal!.HasClaim("amr", "mfa") && await users.GetTwoFactorEnabledAsync(user);
        var identity = new ClaimsIdentity(Server, Claims.Name, Claims.Role);
        identity.AddClaim(new Claim(Claims.Subject, user.Id.ToString()));
        identity.AddClaim(new Claim(AccountPolicies.SecurityStampClaim, AccountSessions.Stamp(user)));
        foreach (var role in await users.GetRolesAsync(user))
        {
            if (role != AccountPolicies.Administrator || confirmedMfa)
            {
                identity.AddClaim(new Claim(Claims.Role, role));
            }
        }
        if (confirmedMfa)
        {
            identity.AddClaim(new Claim(AccountPolicies.AssuranceClaim, "mfa"));
        }

        var token = new ClaimsPrincipal(identity);
        token.SetScopes(request.GetScopes());
        token.SetResources(IdentitySetup.ApiAudience);
        var application = await applications.FindByClientIdAsync(request.ClientId!, cancellationToken);
        if (application is null)
        {
            return Error(Errors.InvalidClient);
        }
        var descriptor = new OpenIddictAuthorizationDescriptor
        {
            ApplicationId = await applications.GetIdAsync(application, cancellationToken),
            Principal = token, Status = Statuses.Valid, Subject = user.Id.ToString(), Type = AuthorizationTypes.Permanent
        };
        descriptor.Scopes.UnionWith(request.GetScopes());
        var authorization = await authorizations.CreateAsync(descriptor, cancellationToken);
        var id = await authorizations.GetIdAsync(authorization, cancellationToken);
        token.SetAuthorizationId(id);
        identity.AddClaim(new Claim(AccountSessions.SessionClaim, id!));
        token.SetDestinations(_ => [Destinations.AccessToken, Destinations.IdentityToken]);
        return Results.SignIn(token, authenticationScheme: Server);
    }

    private static async Task<IResult> ExchangeAsync(HttpContext context, AccountSessions sessions, CancellationToken cancellationToken)
    {
        var result = await context.AuthenticateAsync(Server);
        if (result.Principal is not { } principal || await sessions.FindActiveAsync(principal, cancellationToken) is null)
        {
            return Error(Errors.InvalidGrant);
        }

        return Results.SignIn(principal, authenticationScheme: Server);
    }

    private static async Task<IResult> NativeLogoutAsync(HttpContext context, AccountSessions sessions, CancellationToken cancellationToken)
    {
        var request = context.GetOpenIddictServerRequest()!;
        var hint = await context.AuthenticateAsync(Server);
        if (string.IsNullOrEmpty(request.IdTokenHint) || hint.Principal is not { } session)
        {
            return Error(Errors.InvalidRequest);
        }

        await sessions.RevokeAsync(session, cancellationToken);
        var login = await context.AuthenticateAsync(IdentityConstants.ApplicationScheme);
        if (login.Principal?.FindFirstValue(ClaimTypes.NameIdentifier) == session.FindFirstValue(Claims.Subject))
        {
            await context.SignOutAsync(IdentityConstants.ApplicationScheme);
        }

        return Results.SignOut(authenticationSchemes: [Server]);
    }

    private static IResult Error(string error) => Results.Forbid(new AuthenticationProperties(new Dictionary<string, string?>
    {
        [OpenIddictServerAspNetCoreConstants.Properties.Error] = error
    }), [Server]);
}
