using DinaricChords.Identity;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;

namespace DinaricChords.Api.Features.Identity;

internal static class AccountEndpoints
{
    internal static void MapAccountEndpoints(this RouteGroupBuilder v1)
    {
        var users = v1.MapGroup("/users/me").WithTags("Account").RequireAuthorization(AccountPolicies.Registered)
            .AddEndpointFilter(PreventCachingAsync);
        users.MapGet("/", GetMeAsync).WithName("GetMe").ProducesProblem(401).ProducesProblem(403);
        users.MapPut("/preferences", PutPreferencesAsync).WithName("UpdatePreferences")
            .ProducesProblem(401).ProducesProblem(403).ProducesProblem(409);

        var session = v1.MapGroup("/session").WithTags("Account").RequireAuthorization(AccountPolicies.Registered)
            .AddEndpointFilter(PreventCachingAsync);
        session.MapGet("/csrf", GetCsrf).WithName("GetBrowserCsrf").ProducesProblem(401).ProducesProblem(403);
        session.MapPost("/logout", LogoutAsync).WithName("LogoutSession").ProducesProblem(401).ProducesProblem(403);
    }

    private static async Task<Results<Ok<AccountProfile>, ForbidHttpResult>> GetMeAsync(HttpContext context,
        AccountSessions sessions, CancellationToken cancellationToken) =>
        await sessions.FindActiveAsync(context.User, cancellationToken) is { } user
            ? TypedResults.Ok(await ProfileAsync(context, sessions, user))
            : TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);

    private static async Task<Results<Ok<AccountProfile>, ValidationProblem, ProblemHttpResult, ForbidHttpResult>> PutPreferencesAsync(
        PreferencesUpdate preferences, HttpContext context, AccountSessions sessions, UserManager<AccountUser> users,
        IAntiforgery antiforgery, CancellationToken cancellationToken)
    {
        if (!await ValidateMutationAsync(context, antiforgery))
        {
            return TypedResults.Problem("The CSRF token is missing or invalid.", statusCode: 403);
        }

        var displayName = preferences.DisplayName?.Trim();
        var errors = new Dictionary<string, string[]>();
        if (displayName is { Length: > 80 } || displayName?.Any(char.IsControl) == true)
        {
            errors["displayName"] = ["Enter a display name of up to 80 characters."];
        }
        if (preferences.Theme is not ("system" or "light" or "dark"))
        {
            errors["theme"] = ["Use system, light, or dark."];
        }
        if (preferences.ChordNotation is not ("international" or "balkan"))
        {
            errors["chordNotation"] = ["Use international or balkan."];
        }
        if (errors.Count != 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        if (await sessions.FindActiveAsync(context.User, cancellationToken) is not { } user)
        {
            return TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession]);
        }

        user.DisplayName = string.IsNullOrEmpty(displayName) ? null : displayName;
        user.Theme = preferences.Theme;
        user.ChordNotation = preferences.ChordNotation;
        var result = await users.UpdateAsync(user);
        if (!result.Succeeded)
        {
            return TypedResults.Problem("The account changed while saving preferences.", statusCode: 409);
        }

        return TypedResults.Ok(await ProfileAsync(context, sessions, user));
    }

    private static Results<Ok<CsrfToken>, ForbidHttpResult> GetCsrf(HttpContext context, IAntiforgery antiforgery) =>
        IsBearer(context) ? TypedResults.Forbid(authenticationSchemes: [IdentitySetup.ApiSession])
            : TypedResults.Ok(new CsrfToken(antiforgery.GetAndStoreTokens(context).RequestToken!));

    private static async Task<Results<NoContent, ProblemHttpResult>> LogoutAsync(HttpContext context,
        AccountSessions sessions, IAntiforgery antiforgery, CancellationToken cancellationToken)
    {
        if (!await ValidateMutationAsync(context, antiforgery))
        {
            return TypedResults.Problem("The CSRF token is missing or invalid.", statusCode: 403);
        }

        await sessions.RevokeAsync(context.User, cancellationToken);
        if (!IsBearer(context))
        {
            await context.SignOutAsync(IdentitySetup.Browser);
            await context.SignOutAsync(IdentityConstants.ApplicationScheme);
            await context.SignOutAsync(IdentityConstants.TwoFactorRememberMeScheme);
        }

        return TypedResults.NoContent();
    }

    internal static bool IsBearer(HttpContext context) => context.Request.Headers.ContainsKey("Authorization");

    internal static async Task<bool> ValidateMutationAsync(HttpContext context, IAntiforgery antiforgery)
    {
        if (IsBearer(context))
        {
            return true;
        }

        try
        {
            await antiforgery.ValidateRequestAsync(context);
            return true;
        }
        catch (AntiforgeryValidationException)
        {
            return false;
        }
    }

    private static async Task<AccountProfile> ProfileAsync(HttpContext context, AccountSessions sessions, AccountUser user)
    {
        var roles = new List<string>(2);
        if (await sessions.HasRoleAsync(context.User, user, AccountPolicies.Musician)) roles.Add(AccountPolicies.Musician);
        if (await sessions.HasRoleAsync(context.User, user, AccountPolicies.Administrator, requireMfa: true))
        {
            roles.Add(AccountPolicies.SystemAdministrator);
        }

        return new AccountProfile(user.Id, user.Email!, user.DisplayName, user.Theme, user.ChordNotation, roles);
    }

    private static ValueTask<object?> PreventCachingAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        context.HttpContext.Response.Headers.CacheControl = "no-store";
        return next(context);
    }
}

internal sealed record AccountProfile(Guid Id, string Email, string? DisplayName, string Theme, string ChordNotation,
    IReadOnlyList<string> Roles);
internal sealed record PreferencesUpdate(string? DisplayName, string Theme, string ChordNotation);
internal sealed record CsrfToken(string Token);
