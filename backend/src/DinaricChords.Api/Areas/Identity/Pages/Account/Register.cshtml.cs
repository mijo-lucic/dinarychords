using System.ComponentModel.DataAnnotations;
using System.Net.Mail;
using System.Text;
using System.Text.Encodings.Web;
using DinaricChords.Api.Features.Identity;
using DinaricChords.Identity;
using DinaricChords.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.UI.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace DinaricChords.Api.Areas.Identity.Pages.Account;

[AllowAnonymous]
public sealed class RegisterModel(ILogger<RegisterModel> logger) : PageModel
{
    [BindProperty]
    public RegistrationInput Input { get; set; } = new();

    public bool Sent { get; private set; }

    public void OnGet(bool sent) => Sent = sent;

    public async Task<IActionResult> OnPostAsync([FromServices] UserManager<AccountUser> users,
        [FromServices] DinaricChordsDbContext db, [FromServices] IEmailSender emailSender,
        [FromServices] IWebHostEnvironment environment, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid) return Page();

        var email = Input.Email.Trim();
        var user = await users.FindByEmailAsync(email);
        if (user is null)
        {
            user = new AccountUser { UserName = email, Email = email };
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            try
            {
                var result = await users.CreateAsync(user, Input.Password);
                if (result.Errors.Any(error => error.Code is "DuplicateEmail" or "DuplicateUserName"))
                {
                    return RedirectToPage(new { sent = true });
                }
                if (!result.Succeeded)
                {
                    foreach (var error in result.Errors) ModelState.AddModelError(string.Empty, error.Description);
                    return Page();
                }
                if (!(await users.AddToRoleAsync(user, AccountPolicies.Musician)).Succeeded)
                {
                    throw new InvalidOperationException("Unable to assign the Musician role.");
                }
                await transaction.CommitAsync(cancellationToken);
            }
            catch (DbUpdateException error) when (error.InnerException is PostgresException
                { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "EmailIndex" or "UserNameIndex" })
            {
                return RedirectToPage(new { sent = true });
            }
        }
        else if (user.EmailConfirmed || !await users.CheckPasswordAsync(user, Input.Password))
        {
            return RedirectToPage(new { sent = true });
        }

        var settings = HttpContext.RequestServices.GetRequiredService<IdentitySettings>();
        var code = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(await users.GenerateEmailConfirmationTokenAsync(user)));
        var path = Url.Page("/Account/ConfirmEmail", pageHandler: null, new { area = "Identity", userId = user.Id, code })!;
        var link = new Uri(settings.IssuerUri(environment.IsDevelopment()), path).AbsoluteUri;
        try
        {
            await emailSender.SendEmailAsync(user.Email!, "Confirm your DinaricChords account",
                $"Confirm your email address by <a href=\"{HtmlEncoder.Default.Encode(link)}\">opening this link</a>.");
        }
        catch (SmtpException error)
        {
            logger.LogWarning("Unable to deliver an account confirmation email. SMTP status {SmtpStatus}.", error.StatusCode);
        }
        return RedirectToPage(new { sent = true });
    }

    public sealed class RegistrationInput
    {
        [Required, EmailAddress, StringLength(254)]
        public string Email { get; set; } = "";

        [Required, DataType(DataType.Password), StringLength(128, MinimumLength = 12)]
        public string Password { get; set; } = "";

        [Required, DataType(DataType.Password), Compare(nameof(Password)), Display(Name = "Confirm password")]
        public string ConfirmPassword { get; set; } = "";
    }
}
