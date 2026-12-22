using FluentValidation;
using Microsoft.AspNetCore.Identity;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Infrastructure.Persistence;
using Microsoft.Extensions.Options;
using MoneyTracker.Api.Settings;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.DTOs.Auth;

namespace MoneyTracker.Api.Endpoints;

public record RegisterRequest(string DisplayName, string Email, string Password, string ConfirmPassword);
public record InviteRegisterRequest(string Token, string DisplayName, string Password, string ConfirmPassword);
public record EmailRequest(string Email);
public record ResetPasswordRequest(string Email, string Code, string NewPassword, string ConfirmPassword);
public record ConfirmEmailRequest(string UserId, string Code);
public record InviteRequest(string Email, string InviteUrlTemplate);
public record MessageResponse(string Message);
public record ResendConfirmationResponse(string Message, bool AlreadyConfirmed);

public static class PublicAuthEndpoints
{
    public static IEndpointRouteBuilder MapPublicAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/auth").AllowAnonymous().RequireRateLimiting("auth").RequireNonBlankStrings().WithTags("Auth");

        g.MapPost("/register", async (RegisterRequest r, IUserRegistrationService users, IOptions<ApplicationSettings> app,
            IValidator<RegisterRequestDto> validator, IErrorLogService log) =>
        {
            if (!app.Value.EnablePublicRegistration)
                return Results.Problem("Public registration is currently disabled.", statusCode: StatusCodes.Status403Forbidden);

            var validation = await validator.ValidateAsync(new RegisterRequestDto
            { DisplayName = r.DisplayName, Email = r.Email, Password = r.Password, ConfirmPassword = r.ConfirmPassword });
            if (!validation.IsValid) return Invalid(validation);

            var email = r.Email.Trim().ToLowerInvariant();
            if (await users.UserExistsAsync(email))
            {
                await log.LogMessageAsync("Public registration skipped: email already has an account.", "Warning", "AuthFlow");
                return Results.Problem("This email already has an account. Please sign in.", statusCode: StatusCodes.Status409Conflict);
            }
            return (await users.RegisterPublicAsync(r.DisplayName, email, r.Password)).ToHttp();
        });

        g.MapGet("/invitations/{token}", async (string token, IUserInvitationService invitations) =>
        {
            var r = await invitations.GetValidInvitationAsync(token);
            // Only the invited email and expiry are exposed.
            return r.Success && r.Data is not null
                ? Results.Ok(new { r.Data.Email, r.Data.ExpiresAtUtc })
                : Results.Problem(r.Message, statusCode: StatusCodes.Status400BadRequest);
        });

        g.MapPost("/invite-register", async (InviteRegisterRequest r, IUserRegistrationService users, IUserInvitationService invitations,
            IValidator<AcceptInvitationRequestDto> validator) =>
        {
            var validation = await validator.ValidateAsync(new AcceptInvitationRequestDto
            { Token = r.Token, DisplayName = r.DisplayName, Password = r.Password, ConfirmPassword = r.ConfirmPassword });
            if (!validation.IsValid) return Invalid(validation);

            var invitation = await invitations.GetValidInvitationAsync(r.Token);
            if (!invitation.Success || invitation.Data is null)
                return Results.Problem(invitation.Message, statusCode: StatusCodes.Status400BadRequest);

            if (await users.UserExistsAsync(invitation.Data.Email.Trim().ToLowerInvariant()))
                return Results.Problem("This invitation email already has an account. Please sign in.", statusCode: StatusCodes.Status409Conflict);

            return (await users.RegisterFromInvitationAsync(r.DisplayName, r.Password, invitation.Data)).ToHttp();
        });

        g.MapPost("/forgot-password", async (EmailRequest r, IPasswordResetService reset) =>
        {
            var result = await reset.InitiateResetAsync(r.Email.Trim().ToLowerInvariant());
            // Same answer whether or not the account exists (no user enumeration).
            return result.Success
                ? Results.Ok(new MessageResponse("If the account exists, a reset code was sent."))
                : result.ToHttp();
        });

        g.MapPost("/reset-password", async (ResetPasswordRequest r, IPasswordResetService reset) =>
        {
            var result = await reset.ResetPasswordAsync(r.Email, r.Code, r.NewPassword, r.ConfirmPassword);
            return result.Success ? Results.Ok(new MessageResponse("Password updated if the account exists.")) : result.ToHttp();
        });

        g.MapPost("/confirm-email", async (ConfirmEmailRequest r, IEmailConfirmationService confirmation) =>
            (await confirmation.ConfirmEmailAsync(r.UserId, r.Code)).ToHttp());

        g.MapPost("/resend-confirmation", async (EmailRequest r, HttpContext http, IEmailConfirmationService confirmation,
            IOptions<ApplicationSettings> app, IHostEnvironment env, IErrorLogService log) =>
        {
            var baseUrl = app.Value.PublicBaseUrl?.Trim().TrimEnd('/');
            if (string.IsNullOrEmpty(baseUrl))
            {
                if (!env.IsDevelopment())
                {
                    await log.LogMessageAsync("Confirmation email not sent: PublicBaseUrl is missing.", "Warning", "AuthFlow");
                    return Results.Problem("Email is not configured.", statusCode: StatusCodes.Status500InternalServerError);
                }
                baseUrl = $"{http.Request.Scheme}://{http.Request.Host}";
            }

            var result = await confirmation.ResendConfirmationEmailAsync(r.Email.Trim().ToLowerInvariant(), baseUrl);
            if (!result.Success) return result.ToHttp();
            return Results.Ok(new ResendConfirmationResponse(result.Data
                ? "Email already confirmed. You can sign in."
                : "If the email exists, a confirmation link was sent.", result.Data));
        });

        app.MapPost("/api/v1/invitations", async (InviteRequest r, IUserInvitationService invitations,
            IOptions<ApplicationSettings> app, IOptions<CorsSettings> cors, IValidator<CreateUserInvitationDto> validator,
            ICurrentUserService current, UserManager<ApplicationUser> users) =>
        {
            if (!await IsInvitationAdmin(app.Value, current, users))
                return NotInvitationAdmin();

            // The invite link is emailed from our domain: only allow links that point at our own frontends.
            var allowed = cors.Value.AllowedOrigins.Append(app.Value.PublicBaseUrl)
                .Where(o => !string.IsNullOrWhiteSpace(o)).Select(o => o.TrimEnd('/') + "/");
            if (!r.InviteUrlTemplate.Contains("{token}") ||
                !allowed.Any(o => r.InviteUrlTemplate.StartsWith(o, StringComparison.OrdinalIgnoreCase)))
                return Results.Problem("Invite URL must point to an allowed frontend and contain {token}.", statusCode: StatusCodes.Status400BadRequest);

            var dto = new CreateUserInvitationDto { Email = r.Email, InviteUrlTemplate = r.InviteUrlTemplate };
            var validation = await validator.ValidateAsync(dto);
            if (!validation.IsValid) return Invalid(validation);

            var result = await invitations.CreateOrResendAsync(dto);
            // The link carries the invite token, so it is only returned when the email could not be sent (manual sharing).
            return result.Success
                ? Results.Ok(new { result.Data!.Email, result.Data.EmailSent, InviteUrl = result.Data.EmailSent ? null : result.Data.InviteUrl, result.Message })
                : result.ToHttp();
        }).RequireAuthorization().RequireRateLimiting("auth").RequireNonBlankStrings().WithTags("Invitations");

        app.MapGet("/api/v1/invitations", async (IUserInvitationService invitations, IOptions<ApplicationSettings> app,
            ICurrentUserService current, UserManager<ApplicationUser> users) =>
            !await IsInvitationAdmin(app.Value, current, users) ? NotInvitationAdmin() : (await invitations.ListAsync()).ToHttp())
            .RequireAuthorization().Produces<IReadOnlyList<UserInvitationDto>>().WithTags("Invitations");

        return app;
    }

    private static async Task<bool> IsInvitationAdmin(ApplicationSettings app, ICurrentUserService current, UserManager<ApplicationUser> users)
    {
        var me = current.UserId is { } id ? await users.FindByIdAsync(id.ToString()) : null;
        var admins = app.InvitationAdmins.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        return me?.Email is not null && admins.Contains(me.Email, StringComparer.OrdinalIgnoreCase);
    }

    private static IResult NotInvitationAdmin() =>
        Results.Problem("You are not allowed to send invitations.", statusCode: StatusCodes.Status403Forbidden);

    private static IResult Invalid(FluentValidation.Results.ValidationResult v) => ValidationFilter.ValidationProblem(v.Errors);
}
