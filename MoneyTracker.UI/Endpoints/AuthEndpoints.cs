using System.Security.Claims;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using MoneyTracker.ApiClient.Services;
using MoneyTracker.Application.Constants;
using MoneyTracker.UI.Services.Auth;

namespace MoneyTracker.UI.Endpoints
{
    // Form endpoints of the Blazor frontend. Credentials are verified by MoneyTracker.Api; this host only keeps the
    // browser session (auth cookie + server-side API tokens) and redirects.
    public static class AuthEndpoints
    {
        private const string ChallengeCookie = "mt_login_challenge";
        private const string InfoOtpSent = "A verification code was sent to your email.";
        private const string AccountCreatedUrl = "/login?info=Account%20created%20successfully.%20You%20can%20sign%20in.";

        public static WebApplication MapAuthEndpoints(this WebApplication app)
        {
            var authGroup = app.MapGroup("/auth");

            authGroup.MapPost("/login", async (
                [FromForm] string email,
                [FromForm] string password,
                [FromForm] bool rememberMe,
                [FromForm] string? returnUrl,
                HttpContext http,
                ApiAuthClient auth,
                SessionTokenStore sessions) =>
            {
                var result = await auth.LoginAsync(email, password);
                if (!result.Success)
                {
                    if (result.Message == ServiceMessages.EmailNotConfirmed)
                        return Results.LocalRedirect($"/verify-email-pending?email={Uri.EscapeDataString(email.Trim().ToLowerInvariant())}&error={Uri.EscapeDataString(result.Message)}");
                    return Results.LocalRedirect(BuildLoginUrl(returnUrl, result.Message, null));
                }

                // Two-step verification is off for this user: the API already returned the tokens.
                if (result.Data!.Tokens is { } tokens)
                    return await SignInAsync(http, sessions, tokens, rememberMe, returnUrl);

                SetChallenge(http, result.Data.ChallengeToken);
                return Results.LocalRedirect(BuildOtpUrl(returnUrl, rememberMe, null, InfoOtpSent, result.Data.OtpExpiresAtUtc));
            }).AllowAnonymous();

            authGroup.MapPost("/login-otp", async (
                [FromForm] string code,
                [FromForm] bool rememberMe,
                [FromForm] string? returnUrl,
                [FromForm] string? expiresAtUtc,
                HttpContext http,
                ApiAuthClient auth,
                SessionTokenStore sessions) =>
            {
                var challenge = http.Request.Cookies[ChallengeCookie];
                if (string.IsNullOrEmpty(challenge))
                    return Results.LocalRedirect(BuildLoginUrl(returnUrl, ServiceMessages.SessionExpired, null));

                var result = await auth.VerifyOtpAsync(challenge, code);
                if (!result.Success)
                {
                    if (result.Message == ServiceMessages.SessionExpired)
                    {
                        http.Response.Cookies.Delete(ChallengeCookie);
                        return Results.LocalRedirect(BuildLoginUrl(returnUrl, result.Message, null));
                    }
                    return Results.LocalRedirect(BuildOtpUrl(returnUrl, rememberMe, result.Message, null, ParseUtc(expiresAtUtc)));
                }

                http.Response.Cookies.Delete(ChallengeCookie);
                return await SignInAsync(http, sessions, result.Data!, rememberMe, returnUrl);
            }).AllowAnonymous();

            authGroup.MapPost("/login-otp/resend", async (
                [FromForm] bool rememberMe,
                [FromForm] string? returnUrl,
                HttpContext http,
                ApiAuthClient auth) =>
            {
                var challenge = http.Request.Cookies[ChallengeCookie];
                if (string.IsNullOrEmpty(challenge))
                    return Results.LocalRedirect(BuildLoginUrl(returnUrl, ServiceMessages.SessionExpired, null));

                var result = await auth.ResendOtpAsync(challenge);
                if (!result.Success)
                {
                    if (result.Message == ServiceMessages.SessionExpired)
                        return Results.LocalRedirect(BuildLoginUrl(returnUrl, result.Message, null));
                    return Results.LocalRedirect(BuildOtpUrl(returnUrl, rememberMe, result.Message, null, null));
                }

                SetChallenge(http, result.Data!.ChallengeToken);
                return Results.LocalRedirect(BuildOtpUrl(returnUrl, rememberMe, null, InfoOtpSent, result.Data.OtpExpiresAtUtc));
            }).AllowAnonymous();

            authGroup.MapPost("/resend-confirmation", async (
                [FromForm] string email,
                ApiAuthClient auth) =>
            {
                var normalizedEmail = email.Trim().ToLowerInvariant();
                var result = await auth.ResendConfirmationAsync(normalizedEmail);
                if (!result.Success)
                    return Results.LocalRedirect($"/verify-email-pending?email={Uri.EscapeDataString(normalizedEmail)}&error={Uri.EscapeDataString(result.Message)}");

                if (result.Data?.AlreadyConfirmed == true)
                    return Results.LocalRedirect(BuildLoginUrl(null, null, "Email already confirmed. You can sign in."));

                return Results.LocalRedirect($"/verify-email-pending?email={Uri.EscapeDataString(normalizedEmail)}&info={Uri.EscapeDataString("If the email exists, a confirmation link was sent.")}");
            }).AllowAnonymous();

            authGroup.MapPost("/register", async (
                [FromForm] string displayName,
                [FromForm] string email,
                [FromForm] string password,
                [FromForm] string confirmPassword,
                ApiAuthClient auth) =>
            {
                var result = await auth.RegisterAsync(displayName, email, password, confirmPassword);
                return result.Success
                    ? Results.LocalRedirect(AccountCreatedUrl)
                    : Results.LocalRedirect(BuildRegisterUrl(displayName, email, result.Message));
            }).AllowAnonymous();

            authGroup.MapPost("/invite-register", async (
                [FromForm] string token,
                [FromForm] string displayName,
                [FromForm] string password,
                [FromForm] string confirmPassword,
                ApiAuthClient auth) =>
            {
                var result = await auth.InviteRegisterAsync(token, displayName, password, confirmPassword);
                return result.Success
                    ? Results.LocalRedirect(AccountCreatedUrl)
                    : Results.LocalRedirect($"/invite/register?token={Uri.EscapeDataString(token)}&error={Uri.EscapeDataString(result.Message)}");
            }).AllowAnonymous();

            authGroup.MapPost("/forgot-password", async (
                [FromForm] string email,
                ApiAuthClient auth) =>
            {
                var normalizedEmail = email.Trim().ToLowerInvariant();
                var result = await auth.ForgotPasswordAsync(normalizedEmail);
                if (!result.Success)
                    return Results.LocalRedirect($"/forgot-password?error={Uri.EscapeDataString(result.Message)}");

                // The API answers the same way whether or not the account exists, so this page does too.
                return Results.LocalRedirect($"/reset-password?email={Uri.EscapeDataString(normalizedEmail)}&info={Uri.EscapeDataString("If the account exists, a reset code was sent to your email.")}");
            }).AllowAnonymous();

            authGroup.MapPost("/reset-password", async (
                [FromForm] string email,
                [FromForm] string code,
                [FromForm] string newPassword,
                [FromForm] string confirmPassword,
                ApiAuthClient auth) =>
            {
                var result = await auth.ResetPasswordAsync(email, code, newPassword, confirmPassword);
                return result.Success
                    ? Results.LocalRedirect("/login?info=Password%20updated%20if%20the%20account%20exists.")
                    : Results.LocalRedirect($"/reset-password?email={Uri.EscapeDataString(email)}&error={Uri.EscapeDataString(result.Message)}");
            }).AllowAnonymous();

            authGroup.MapGet("/logout", async (
                HttpContext http,
                ApiAuthClient auth,
                SessionTokenStore sessions) =>
            {
                var sid = http.User.FindFirstValue(SessionTokenStore.SessionIdClaim);
                var session = sessions.Get(sid);
                sessions.Remove(sid);
                if (session is not null)
                    await auth.LogoutAsync(session.RefreshToken);

                await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                return Results.LocalRedirect("/login");
            }).AllowAnonymous();

            return app;
        }

        // The challenge is an API-signed, short-lived token that is useless without the emailed code.
        private static void SetChallenge(HttpContext http, string token) =>
            http.Response.Cookies.Append(ChallengeCookie, token, new CookieOptions
            {
                HttpOnly = true,
                Secure = http.Request.IsHttps,
                SameSite = SameSiteMode.Lax,
                Path = "/auth",
                MaxAge = TimeSpan.FromMinutes(10)
            });

        // The access token comes straight from the API over the private link, so its payload is read without re-validating.
        private static async Task<IResult> SignInAsync(HttpContext http, SessionTokenStore sessions, MoneyTracker.Application.DTOs.Auth.AuthTokensDto tokens, bool rememberMe, string? returnUrl)
        {
            var sid = sessions.Create(tokens);
            await http.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                BuildPrincipal(tokens.AccessToken, sid),
                new AuthenticationProperties { IsPersistent = rememberMe });
            return Results.LocalRedirect(SafeReturnUrl(returnUrl));
        }

        private static ClaimsPrincipal BuildPrincipal(string accessToken, string sid)
        {
            var parts = accessToken.Split('.');
            var payload = parts[1].Replace('-', '+').Replace('_', '/');
            payload = payload.PadRight(payload.Length + (4 - payload.Length % 4) % 4, '=');
            using var doc = JsonDocument.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(payload)));

            string? Claim(string name) => doc.RootElement.TryGetProperty(name, out var v) ? v.GetString() : null;

            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, Claim("sub")!),
                new(CustomClaimTypes.TenantId, Claim(CustomClaimTypes.TenantId)!),
                new(SessionTokenStore.SessionIdClaim, sid)
            };
            if (Claim("email") is { } email) claims.Add(new Claim(ClaimTypes.Email, email));
            if (Claim("display_name") is { } name) claims.Add(new Claim("display_name", name));

            return new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
        }

        private static string SafeReturnUrl(string? returnUrl)
            => !string.IsNullOrWhiteSpace(returnUrl) && returnUrl.StartsWith('/') && !returnUrl.StartsWith("//") ? returnUrl : "/";

        private static string BuildLoginUrl(string? returnUrl, string? error, string? info)
        {
            var url = $"/login?returnUrl={Uri.EscapeDataString(SafeReturnUrl(returnUrl))}";
            if (!string.IsNullOrWhiteSpace(error)) url += $"&error={Uri.EscapeDataString(error)}";
            if (!string.IsNullOrWhiteSpace(info)) url += $"&info={Uri.EscapeDataString(info)}";
            return url;
        }

        private static string BuildOtpUrl(string? returnUrl, bool rememberMe, string? error, string? info, DateTime? expiresAtUtc)
        {
            var url = $"/login-otp?returnUrl={Uri.EscapeDataString(SafeReturnUrl(returnUrl))}&rememberMe={rememberMe.ToString().ToLowerInvariant()}";
            if (!string.IsNullOrWhiteSpace(error)) url += $"&error={Uri.EscapeDataString(error)}";
            if (!string.IsNullOrWhiteSpace(info)) url += $"&info={Uri.EscapeDataString(info)}";
            if (expiresAtUtc.HasValue) url += $"&expiresAtUtc={Uri.EscapeDataString(expiresAtUtc.Value.ToString("O"))}";
            return url;
        }

        private static string BuildRegisterUrl(string? displayName, string? email, string? error)
        {
            var query = new List<string>();
            if (!string.IsNullOrWhiteSpace(displayName)) query.Add($"displayName={Uri.EscapeDataString(displayName)}");
            if (!string.IsNullOrWhiteSpace(email)) query.Add($"email={Uri.EscapeDataString(email)}");
            if (!string.IsNullOrWhiteSpace(error)) query.Add($"error={Uri.EscapeDataString(error)}");
            return query.Count == 0 ? "/register" : $"/register?{string.Join("&", query)}";
        }

        private static DateTime? ParseUtc(string? value) =>
            DateTime.TryParse(value, null,
                System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal,
                out var parsed) ? parsed : null;
    }
}
