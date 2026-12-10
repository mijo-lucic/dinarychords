using System.Net.Mail;
using System.Text;
using System.Text.Encodings.Web;
using System.Threading.Channels;
using System.Threading.RateLimiting;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.AspNetCore.WebUtilities;

namespace DinaricChords.Api.Features.Identity;

internal sealed class PasswordResetMail(IServiceScopeFactory scopes, LinkGenerator links, IdentitySettings identity,
    IWebHostEnvironment environment, ILogger<PasswordResetMail> logger) : BackgroundService
{
    private readonly Channel<string> requests = Channel.CreateBounded<string>(new BoundedChannelOptions(128)
    {
        SingleReader = true,
        FullMode = BoundedChannelFullMode.Wait
    });
    private readonly PartitionedRateLimiter<Guid> deliveries = PartitionedRateLimiter.Create<Guid, Guid>(id =>
        RateLimitPartition.GetFixedWindowLimiter(id, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 1,
            Window = TimeSpan.FromMinutes(1)
        }));

    // Queue every valid-looking address so the HTTP response does not wait for account lookup or SMTP.
    internal bool Request(string email) => requests.Writer.TryWrite(email);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var email in requests.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await SendAsync(email);
            }
            catch (SmtpException error)
            {
                logger.LogWarning("Unable to deliver a password reset email. SMTP status {SmtpStatus}.", error.StatusCode);
            }
            catch (Exception error)
            {
                // Exceptions from dependencies can contain the recipient or link. Log the error type only.
                logger.LogError("Unable to process a password reset email. Error type {ErrorType}.", error.GetType().Name);
            }
        }
    }

    private async Task SendAsync(string email)
    {
        await using var scope = scopes.CreateAsyncScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<AccountUser>>();
        var user = await users.FindByEmailAsync(email);
        if (user?.Email is not { } recipient || !await users.IsEmailConfirmedAsync(user)) return;

        using var lease = deliveries.AttemptAcquire(user.Id);
        if (!lease.IsAcquired) return;

        var code = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(await users.GeneratePasswordResetTokenAsync(user)));
        var path = links.GetPathByPage("/Account/ResetPassword", values: new { area = "Identity", code })
            ?? throw new InvalidOperationException("Unable to resolve the password reset page.");
        var url = new Uri(identity.IssuerUri(environment.IsDevelopment()), path).AbsoluteUri;
        var sender = scope.ServiceProvider.GetRequiredService<IEmailSender>();
        await sender.SendEmailAsync(recipient, "Reset your DinaricChords password",
            $"<p><a href=\"{HtmlEncoder.Default.Encode(url)}\">Reset your password</a>. This link expires in {PasswordResetTokenOptions.LifetimeMinutes} minutes.</p>"
            + "<p>If you did not request a password reset, you can ignore this email.</p>");
    }

    public override void Dispose()
    {
        base.Dispose();
        deliveries.Dispose();
    }
}
