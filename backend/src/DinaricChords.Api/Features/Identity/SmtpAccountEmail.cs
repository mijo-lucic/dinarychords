using System.Net;
using System.Net.Mail;
using Microsoft.AspNetCore.Identity.UI.Services;

namespace DinaricChords.Api.Features.Identity;

internal sealed class SmtpAccountEmail(IdentitySettings settings) : IEmailSender
{
    public async Task SendEmailAsync(string email, string subject, string htmlMessage)
    {
        var smtp = settings.Smtp;
        using var client = smtp.UsesPickupDirectory
            ? new SmtpClient
            {
                DeliveryMethod = SmtpDeliveryMethod.SpecifiedPickupDirectory,
                PickupDirectoryLocation = Directory.CreateDirectory(smtp.PickupDirectory!).FullName
            }
            : new SmtpClient(smtp.Host!, smtp.Port) { EnableSsl = true };
        if (!smtp.UsesPickupDirectory && !string.IsNullOrEmpty(smtp.User))
        {
            client.Credentials = new NetworkCredential(smtp.User, smtp.Password);
        }

        using var message = new MailMessage(smtp.From!, email, subject, htmlMessage) { IsBodyHtml = true };
        await client.SendMailAsync(message);
    }
}
