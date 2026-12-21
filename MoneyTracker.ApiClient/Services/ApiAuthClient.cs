using Microsoft.AspNetCore.Http;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Auth;

namespace MoneyTracker.ApiClient.Services;

// Credential endpoints for a server-side frontend. The API rate-limits and audits per IP, so the real client IP and
// user agent are forwarded (the API only listens on a private network and trusts X-Forwarded-For from this host).
public class ApiAuthClient(ApiHttpClient api, IHttpContextAccessor accessor)
{
    public Task<OperationResult<TokenLoginResultDto>> LoginAsync(string email, string password) =>
        api.SendAsync<TokenLoginResultDto>(HttpMethod.Post, "auth/login", new { email, password }, ClientHeaders(), anonymous: true);

    public Task<OperationResult<AuthTokensDto>> VerifyOtpAsync(string challengeToken, string code) =>
        api.SendAsync<AuthTokensDto>(HttpMethod.Post, "auth/login-otp", new { challengeToken, code }, ClientHeaders(), anonymous: true);

    public Task<OperationResult<TokenLoginResultDto>> ResendOtpAsync(string challengeToken) =>
        api.SendAsync<TokenLoginResultDto>(HttpMethod.Post, "auth/login-otp/resend", new { challengeToken }, ClientHeaders(), anonymous: true);

    public Task<OperationResult<AuthTokensDto>> RefreshAsync(string refreshToken) =>
        api.SendAsync<AuthTokensDto>(HttpMethod.Post, "auth/refresh", new { refreshToken }, ClientHeaders(), anonymous: true);

    public Task<OperationResult> LogoutAsync(string refreshToken) =>
        api.SendAsync(HttpMethod.Post, "auth/logout", new { refreshToken }, ClientHeaders(), anonymous: true);

    public Task<OperationResult> RegisterAsync(string displayName, string email, string password, string confirmPassword) =>
        api.SendAsync(HttpMethod.Post, "auth/register", new { displayName, email, password, confirmPassword }, ClientHeaders(), anonymous: true);

    public Task<OperationResult> InviteRegisterAsync(string token, string displayName, string password, string confirmPassword) =>
        api.SendAsync(HttpMethod.Post, "auth/invite-register", new { token, displayName, password, confirmPassword }, ClientHeaders(), anonymous: true);

    public Task<OperationResult> ForgotPasswordAsync(string email) =>
        api.SendAsync(HttpMethod.Post, "auth/forgot-password", new { email }, ClientHeaders(), anonymous: true);

    public Task<OperationResult> ResetPasswordAsync(string email, string code, string newPassword, string confirmPassword) =>
        api.SendAsync(HttpMethod.Post, "auth/reset-password", new { email, code, newPassword, confirmPassword }, ClientHeaders(), anonymous: true);

    public Task<OperationResult<ResendConfirmationResult>> ResendConfirmationAsync(string email) =>
        api.SendAsync<ResendConfirmationResult>(HttpMethod.Post, "auth/resend-confirmation", new { email }, ClientHeaders(), anonymous: true);

    private Dictionary<string, string> ClientHeaders()
    {
        var headers = new Dictionary<string, string>();
        var http = accessor.HttpContext;
        if (http?.Connection.RemoteIpAddress is { } ip) headers["X-Forwarded-For"] = ip.ToString();
        var ua = http?.Request.Headers.UserAgent.ToString();
        if (!string.IsNullOrEmpty(ua)) headers["User-Agent"] = ua;
        return headers;
    }
}
