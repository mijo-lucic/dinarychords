using System.ComponentModel.DataAnnotations;
using System.Text;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.AspNetCore.WebUtilities;

namespace DinaricChords.Api.Areas.Identity.Pages.Account;

[AllowAnonymous]
public sealed class ResetPasswordModel(UserManager<AccountUser> users) : PageModel
{
    [BindProperty]
    public ResetPasswordInput Input { get; set; } = new();

    public bool CanReset { get; private set; }

    public void OnGet(string? code)
    {
        CanReset = DecodeToken(code) is not null;
        if (CanReset) Input.Code = code!;
    }

    public async Task<IActionResult> OnPostAsync()
    {
        var token = DecodeToken(Input.Code);
        if (token is null) return Page();

        CanReset = true;
        if (!ModelState.IsValid) return Page();

        var user = await users.FindByEmailAsync(Input.Email.Trim());
        if (user is null || !await users.IsEmailConfirmedAsync(user)) return InvalidLink();

        var result = await users.ResetPasswordAsync(user, token, Input.Password);
        if (result.Succeeded) return RedirectToPage("./ResetPasswordConfirmation");

        if (result.Errors.Any(error => error.Code is nameof(IdentityErrorDescriber.InvalidToken) or nameof(IdentityErrorDescriber.ConcurrencyFailure)))
        {
            return InvalidLink();
        }

        foreach (var error in result.Errors) ModelState.AddModelError(string.Empty, error.Description);
        return Page();
    }

    private IActionResult InvalidLink()
    {
        CanReset = false;
        return Page();
    }

    private static string? DecodeToken(string? code)
    {
        if (code is not { Length: > 0 and <= 2048 }) return null;
        try
        {
            return Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(code));
        }
        catch (FormatException)
        {
            return null;
        }
    }

    public sealed class ResetPasswordInput
    {
        [Required, EmailAddress, StringLength(254)]
        public string Email { get; set; } = "";

        [Required, DataType(DataType.Password), StringLength(128, MinimumLength = 12), Display(Name = "New password")]
        public string Password { get; set; } = "";

        [Required, DataType(DataType.Password), Compare(nameof(Password)), StringLength(128), Display(Name = "Confirm new password")]
        public string ConfirmPassword { get; set; } = "";

        [Required, StringLength(2048)]
        public string Code { get; set; } = "";
    }
}
