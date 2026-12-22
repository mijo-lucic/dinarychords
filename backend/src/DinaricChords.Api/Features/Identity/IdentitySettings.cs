namespace DinaricChords.Api.Features.Identity;

internal sealed class IdentitySettings
{
    public bool Enabled { get; init; }
    public string? Issuer { get; init; }
    public string? WebOrigin { get; init; }
    public string? WebClientSecret { get; init; }
    public string? NativeRedirectUri { get; init; }
    public string? NativeLogoutUri { get; init; }
    public bool RegistrationEnabled { get; init; }
    public string? AdministratorEmail { get; init; }
    public string? SigningCertificatePath { get; init; }
    public string? PreviousSigningCertificatePath { get; init; }
    public string? EncryptionCertificatePath { get; init; }
    public string? PreviousEncryptionCertificatePath { get; init; }
    public string? CertificatePassword { get; init; }
    public string? KeyDirectory { get; init; }
    public SmtpSettings Smtp { get; init; } = new();

    public Uri IssuerUri(bool development) => Origin(Issuer, nameof(Issuer), development);
    public Uri FrontendUri(bool development) => Origin(WebOrigin, nameof(WebOrigin), development);

    private static Uri Origin(string? value, string name, bool development)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.UserInfo.Length > 0 || uri.Query.Length > 0
            || uri.Fragment.Length > 0 || uri.AbsolutePath != "/" || (uri.Scheme != Uri.UriSchemeHttps
            && !(development && uri.Scheme == Uri.UriSchemeHttp && uri.IsLoopback)))
        {
            throw new InvalidOperationException($"Identity:{name} must be an HTTPS origin or a Development loopback origin.");
        }

        return uri;
    }
}

internal sealed class SmtpSettings
{
    public string? Host { get; init; }
    public int Port { get; init; } = 587;
    public string? From { get; init; }
    public string? User { get; init; }
    public string? Password { get; init; }
    public string? PickupDirectory { get; init; }
    public bool UsesPickupDirectory => !string.IsNullOrWhiteSpace(PickupDirectory);
    public bool IsConfigured => (UsesPickupDirectory || !string.IsNullOrWhiteSpace(Host))
        && !string.IsNullOrWhiteSpace(From);
}
