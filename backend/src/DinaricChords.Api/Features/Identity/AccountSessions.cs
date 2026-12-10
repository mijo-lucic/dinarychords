using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using OpenIddict.Abstractions;

namespace DinaricChords.Api.Features.Identity;

internal sealed class AccountSessions(UserManager<AccountUser> users, IOpenIddictAuthorizationManager authorizations)
{
    internal const string SessionClaim = "sid";

    internal async Task<AccountUser?> FindActiveAsync(ClaimsPrincipal? principal, CancellationToken cancellationToken)
    {
        if (principal?.FindFirstValue(OpenIddictConstants.Claims.Subject) is not { } subject
            || !Guid.TryParse(subject, out _)
            || await users.FindByIdAsync(subject) is not { } user
            || !await users.IsEmailConfirmedAsync(user) || await users.IsLockedOutAsync(user)
            || principal.FindFirstValue(AccountPolicies.SecurityStampClaim) != Stamp(user)
            || principal.FindFirstValue(SessionClaim) is not { } session
            || await authorizations.FindByIdAsync(session, cancellationToken) is not { } authorization
            || !await authorizations.HasStatusAsync(authorization, OpenIddictConstants.Statuses.Valid, cancellationToken))
        {
            return null;
        }

        return user;
    }

    internal async Task RevokeAsync(ClaimsPrincipal principal, CancellationToken cancellationToken)
    {
        if (principal.FindFirstValue(SessionClaim) is { } id
            && await authorizations.FindByIdAsync(id, cancellationToken) is { } authorization)
        {
            if (!await authorizations.TryRevokeAsync(authorization, cancellationToken)
                && await authorizations.HasStatusAsync(authorization, OpenIddictConstants.Statuses.Valid, cancellationToken))
            {
                throw new InvalidOperationException("Unable to revoke the authorization session.");
            }
        }
    }

    internal static string Stamp(AccountUser user) => Convert.ToHexString(
        SHA256.HashData(Encoding.UTF8.GetBytes(user.SecurityStamp ?? string.Empty)));

    internal async Task<bool> HasRoleAsync(ClaimsPrincipal principal, AccountUser user, string role, bool requireMfa = false) =>
        principal.IsInRole(role) && await users.IsInRoleAsync(user, role)
        && (!requireMfa || (principal.HasClaim(AccountPolicies.AssuranceClaim, "mfa") && await users.GetTwoFactorEnabledAsync(user)));
}

internal sealed record ActiveAccountRequirement(string? Role, bool RequireMfa) : IAuthorizationRequirement;

internal sealed class ActiveAccountHandler(AccountSessions sessions)
    : AuthorizationHandler<ActiveAccountRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, ActiveAccountRequirement requirement)
    {
        var cancellationToken = (context.Resource as HttpContext)?.RequestAborted ?? CancellationToken.None;
        if (await sessions.FindActiveAsync(context.User, cancellationToken) is { } user
            && (requirement.Role is null || await sessions.HasRoleAsync(context.User, user, requirement.Role, requirement.RequireMfa)))
        {
            context.Succeed(requirement);
        }
    }
}
