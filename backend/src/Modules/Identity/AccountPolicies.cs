namespace DinaricChords.Identity;

public static class AccountPolicies
{
    public const string Registered = "Registered";
    public const string Contributor = "Contributor";
    public const string Moderator = "Moderator";
    public const string Administrator = "Administrator";
    public const string AssuranceClaim = "dc_mfa";
    public const string SecurityStampClaim = "dc_stamp";
}
