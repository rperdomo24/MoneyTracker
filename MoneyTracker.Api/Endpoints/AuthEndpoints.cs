using FluentValidation;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Auth;
using MoneyTracker.Application.Interfaces;

namespace MoneyTracker.Api.Endpoints;

public record LoginRequest(string Email, string Password);
public record OtpRequest(string ChallengeToken, string Code);
public record ChallengeRequest(string ChallengeToken);
public record RefreshRequest(string RefreshToken);

public static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/auth").AllowAnonymous().RequireRateLimiting("auth").RequireNonBlankStrings().WithTags("Auth");

        group.MapPost("/login", async (LoginRequest req, HttpContext http, ITokenAuthService auth, IValidator<LoginRequestDto> validator) =>
        {
            var validation = await validator.ValidateAsync(new LoginRequestDto { Email = req.Email, Password = req.Password });
            if (!validation.IsValid) return Invalid(validation);
            return (await auth.LoginAsync(req.Email, req.Password, Ctx(http))).ToAuthHttp();
        });

        group.MapPost("/login-otp", async (OtpRequest req, HttpContext http, ITokenAuthService auth, IValidator<LoginOtpRequestDto> validator) =>
        {
            var validation = await validator.ValidateAsync(new LoginOtpRequestDto { Code = req.Code });
            if (!validation.IsValid) return Invalid(validation);
            return (await auth.VerifyOtpAsync(req.ChallengeToken, req.Code, Ctx(http))).ToAuthHttp();
        });

        group.MapPost("/login-otp/resend", async (ChallengeRequest req, HttpContext http, ITokenAuthService auth) =>
            (await auth.ResendOtpAsync(req.ChallengeToken, Ctx(http))).ToAuthHttp());

        // Session upkeep gets a looser budget than credential endpoints (shared NAT, several tabs).
        group.MapPost("/refresh", async (RefreshRequest req, HttpContext http, ITokenAuthService auth) =>
            (await auth.RefreshAsync(req.RefreshToken, Ctx(http))).ToAuthHttp()).RequireRateLimiting("auth-session");

        group.MapPost("/logout", async (RefreshRequest req, HttpContext http, ITokenAuthService auth) =>
            (await auth.LogoutAsync(req.RefreshToken, Ctx(http))).ToHttp()).RequireRateLimiting("auth-session");

        return app;
    }

    private static IResult Invalid(FluentValidation.Results.ValidationResult v) =>
        Results.Problem(string.Join(" ", v.Errors.Select(e => e.ErrorMessage).Distinct()), statusCode: StatusCodes.Status400BadRequest);

    private static RequestContextDto Ctx(HttpContext http) => new()
    {
        // UseForwardedHeaders already resolved the proxy chain into RemoteIpAddress.
        IpAddress = http.Connection.RemoteIpAddress?.ToString(),
        UserAgent = http.Request.Headers.UserAgent.ToString(),
        HttpMethod = http.Request.Method,
        Path = http.Request.Path,
        TraceId = http.TraceIdentifier
    };

    // Auth failures are 401 regardless of message so clients can branch on status only.
    private static IResult ToAuthHttp<T>(this OperationResult<T> r) =>
        r.Success ? Results.Ok(r.Data) : Results.Problem(r.Message, statusCode: StatusCodes.Status401Unauthorized);
}
