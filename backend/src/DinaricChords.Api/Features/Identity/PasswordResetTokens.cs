using DinaricChords.Identity;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace DinaricChords.Api.Features.Identity;

internal sealed class PasswordResetTokenOptions : DataProtectionTokenProviderOptions
{
    internal const int LifetimeMinutes = 30;

    // Keep the framework's protection purpose so links issued before this change can still work within the new lifetime.
    public PasswordResetTokenOptions() => TokenLifespan = TimeSpan.FromMinutes(LifetimeMinutes);
}

internal sealed class PasswordResetTokens(IDataProtectionProvider protection, IOptions<PasswordResetTokenOptions> options,
    ILogger<DataProtectorTokenProvider<AccountUser>> logger) : DataProtectorTokenProvider<AccountUser>(protection, options, logger)
{
    internal const string ProviderName = "DinaricChords.PasswordReset";
}
