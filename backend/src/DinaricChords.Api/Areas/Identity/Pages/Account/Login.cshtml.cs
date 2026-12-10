using System.ComponentModel.DataAnnotations;
using DinaricChords.Api.Features.Identity;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace DinaricChords.Api.Areas.Identity.Pages.Account;

[AllowAnonymous]
public sealed class LoginModel(SignInManager<AccountUser> signInManager) : PageModel
{
    [BindProperty]
    public LoginInput Input { get; set; } = new();
    public bool RegistrationEnabled => Settings.RegistrationEnabled;
    public bool PasswordRecoveryEnabled => Settings.Smtp.IsConfigured;
    public string ReturnUrl { get; private set; } = "/session/login";

    private IdentitySettings Settings => HttpContext.RequestServices.GetRequiredService<IdentitySettings>();

    public void OnGet(string? returnUrl) => ReturnUrl = LocalReturnUrl(returnUrl);

    public async Task<IActionResult> OnPostAsync(string? returnUrl)
    {
        ReturnUrl = LocalReturnUrl(returnUrl);
        if (!ModelState.IsValid) return Page();

        var user = await signInManager.UserManager.FindByEmailAsync(Input.Email.Trim());
        var result = user is null ? Microsoft.AspNetCore.Identity.SignInResult.Failed
            : await signInManager.PasswordSignInAsync(user, Input.Password, isPersistent: false, lockoutOnFailure: true);
        if (result.Succeeded) return LocalRedirect(ReturnUrl);
        if (result.RequiresTwoFactor)
        {
            return RedirectToPage("./LoginWith2fa", new { ReturnUrl });
        }

        ModelState.AddModelError(string.Empty, "Unable to sign in. Check your credentials and confirm your email address.");
        return Page();
    }

    private string LocalReturnUrl(string? url) => Url.IsLocalUrl(url) ? url! : "/session/login";

    public sealed class LoginInput
    {
        [Required, EmailAddress, StringLength(254)]
        public string Email { get; set; } = "";

        [Required, DataType(DataType.Password), StringLength(128)]
        public string Password { get; set; } = "";
    }
}
