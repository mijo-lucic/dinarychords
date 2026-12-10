using System.ComponentModel.DataAnnotations;
using DinaricChords.Api.Features.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace DinaricChords.Api.Areas.Identity.Pages.Account;

[AllowAnonymous]
public sealed class ForgotPasswordModel : PageModel
{
    [BindProperty]
    public ForgotPasswordInput Input { get; set; } = new();

    public IActionResult OnPost()
    {
        if (!ModelState.IsValid) return Page();

        var mail = HttpContext.RequestServices.GetRequiredService<PasswordResetMail>();
        if (!mail.Request(Input.Email.Trim()))
        {
            Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            ModelState.AddModelError(string.Empty, "Password reset is temporarily unavailable. Try again shortly.");
            return Page();
        }

        return RedirectToPage("./ForgotPasswordConfirmation");
    }

    public sealed class ForgotPasswordInput
    {
        [Required, EmailAddress, StringLength(254)]
        public string Email { get; set; } = "";
    }
}
