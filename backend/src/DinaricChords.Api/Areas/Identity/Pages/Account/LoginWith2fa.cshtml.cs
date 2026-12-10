using System.ComponentModel.DataAnnotations;
using DinaricChords.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace DinaricChords.Api.Areas.Identity.Pages.Account;

[AllowAnonymous]
public sealed class LoginWith2faModel(SignInManager<AccountUser> signInManager) : PageModel
{
    [BindProperty, Required, StringLength(16), Display(Name = "Authenticator code")]
    public string Code { get; set; } = "";

    [BindProperty, Display(Name = "Remember this browser")]
    public bool RememberMachine { get; set; }

    public string ReturnUrl { get; private set; } = "/session/login";
    public bool CanRemember { get; private set; }

    public async Task<IActionResult> OnGetAsync(string? returnUrl) =>
        await LoadUserAsync(returnUrl) ? Page() : RedirectToPage("./Login", new { ReturnUrl });

    public async Task<IActionResult> OnPostAsync(string? returnUrl)
    {
        if (!await LoadUserAsync(returnUrl)) return RedirectToPage("./Login", new { ReturnUrl });

        var code = (Code ?? "").Replace(" ", "", StringComparison.Ordinal).Replace("-", "", StringComparison.Ordinal);
        if (!ModelState.IsValid || code.Length != 6 || !code.All(char.IsAsciiDigit))
        {
            ModelState.AddModelError(string.Empty, "Enter the six-digit code from your authenticator.");
            return Page();
        }

        var result = await signInManager.TwoFactorAuthenticatorSignInAsync(code, isPersistent: false,
            rememberClient: CanRemember && RememberMachine);
        if (result.Succeeded) return LocalRedirect(ReturnUrl);

        ModelState.AddModelError(string.Empty, "Unable to sign in with that code.");
        return Page();
    }

    private async Task<bool> LoadUserAsync(string? returnUrl)
    {
        ReturnUrl = Url.IsLocalUrl(returnUrl) ? returnUrl! : "/session/login";
        if (await signInManager.GetTwoFactorAuthenticationUserAsync() is not { } user) return false;

        CanRemember = !await signInManager.UserManager.IsInRoleAsync(user, AccountPolicies.Administrator);
        return true;
    }
}
