using Microsoft.AspNetCore.Identity;

namespace DinaricChords.Identity;

public sealed class AccountUser : IdentityUser<Guid>
{
    public string? DisplayName { get; set; }
    public string Theme { get; set; } = "system";
    public string ChordNotation { get; set; } = "international";
}
