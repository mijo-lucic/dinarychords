using DinaricChords.Identity;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace DinaricChords.Api.Features.Identity;

internal sealed class AccountSignInManager(UserManager<AccountUser> users, IHttpContextAccessor context,
    IUserClaimsPrincipalFactory<AccountUser> claims, IOptions<IdentityOptions> options, ILogger<SignInManager<AccountUser>> logger,
    IAuthenticationSchemeProvider schemes, IUserConfirmation<AccountUser> confirmation)
    : SignInManager<AccountUser>(users, context, claims, options, logger, schemes, confirmation)
{
    public override async Task<bool> IsTwoFactorClientRememberedAsync(AccountUser user) =>
        await base.IsTwoFactorClientRememberedAsync(user) && !await UserManager.IsInRoleAsync(user, AccountPolicies.Administrator);
}
