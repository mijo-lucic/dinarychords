using DinaricChords.Identity;
using Microsoft.AspNetCore.Identity;
using OpenIddict.Abstractions;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace DinaricChords.Api.Features.Identity;

internal static class IdentityProvisioning
{
    internal static async Task ConfigureAsync(IServiceProvider services, IdentitySettings settings, bool development)
    {
        if (!settings.Enabled)
        {
            throw new InvalidOperationException("Enable Identity before configuring its clients and roles.");
        }

        var roles = services.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        foreach (var name in new[] { AccountPolicies.Musician, AccountPolicies.Contributor, AccountPolicies.Moderator, AccountPolicies.Administrator })
        {
            if (!await roles.RoleExistsAsync(name))
            {
                EnsureSucceeded(await roles.CreateAsync(new IdentityRole<Guid>(name)));
            }
        }

        var applications = services.GetRequiredService<IOpenIddictApplicationManager>();
        var web = new OpenIddictApplicationDescriptor
        {
            ClientId = IdentitySetup.WebClient, ClientType = ClientTypes.Confidential,
            ClientSecret = settings.WebClientSecret, ConsentType = ConsentTypes.Implicit,
            DisplayName = "DinaricChords Web",
            RedirectUris = { new Uri(settings.IssuerUri(development), "/signin-dinaricchords") },
            Permissions = { Permissions.Endpoints.Authorization, Permissions.Endpoints.Token,
                Permissions.GrantTypes.AuthorizationCode, Permissions.ResponseTypes.Code }
        };
        await UpsertAsync(applications, web);

        var native = new OpenIddictApplicationDescriptor
        {
            ClientId = IdentitySetup.NativeClient, ClientType = ClientTypes.Public, ConsentType = ConsentTypes.Implicit,
            ApplicationType = ApplicationTypes.Native, DisplayName = "DinaricChords Mobile",
            RedirectUris = { NativeUri(settings.NativeRedirectUri, nameof(settings.NativeRedirectUri), development) },
            PostLogoutRedirectUris = { NativeUri(settings.NativeLogoutUri, nameof(settings.NativeLogoutUri), development) },
            Permissions = { Permissions.Endpoints.Authorization, Permissions.Endpoints.Token, Permissions.Endpoints.Revocation,
                Permissions.Endpoints.EndSession, Permissions.GrantTypes.AuthorizationCode, Permissions.GrantTypes.RefreshToken,
                Permissions.ResponseTypes.Code }
        };
        await UpsertAsync(applications, native);
    }

    internal static async Task GrantAdministratorAsync(IServiceProvider services, IdentitySettings settings)
    {
        var users = services.GetRequiredService<UserManager<AccountUser>>();
        var email = settings.AdministratorEmail ?? throw new InvalidOperationException("Set Identity:AdministratorEmail.");
        var user = await users.FindByEmailAsync(email);
        if (user is null || !await users.IsEmailConfirmedAsync(user) || !await users.GetTwoFactorEnabledAsync(user)
            || string.IsNullOrEmpty(await users.GetAuthenticatorKeyAsync(user)))
        {
            throw new InvalidOperationException("Administrator enrollment requires a confirmed account with an authenticator configured.");
        }

        if (!await users.IsInRoleAsync(user, AccountPolicies.Administrator))
        {
            EnsureSucceeded(await users.AddToRoleAsync(user, AccountPolicies.Administrator));
        }
        // A retry also invalidates sessions if the prior run stopped after adding the role.
        EnsureSucceeded(await users.UpdateSecurityStampAsync(user));
    }

    private static async Task UpsertAsync(IOpenIddictApplicationManager applications, OpenIddictApplicationDescriptor descriptor)
    {
        if (await applications.FindByClientIdAsync(descriptor.ClientId!) is { } existing)
        {
            await applications.UpdateAsync(existing, descriptor);
        }
        else
        {
            await applications.CreateAsync(descriptor);
        }
    }

    private static Uri NativeUri(string? value, string setting, bool development)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Fragment.Length > 0 || uri.UserInfo.Length > 0
            || (uri.Scheme != "dinaricchords" && uri.Scheme != Uri.UriSchemeHttps
                && !(development && uri.Scheme == Uri.UriSchemeHttp && uri.IsLoopback)))
        {
            throw new InvalidOperationException($"Configure Identity:{setting} with an exact native app or HTTPS redirect URI.");
        }

        return uri;
    }

    private static void EnsureSucceeded(IdentityResult result)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(string.Join(", ", result.Errors.Select(error => error.Code)));
        }
    }
}
