using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Constants;
using MoneyTracker.Application.DTOs.Auth;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Interfaces;
using MoneyTracker.Infrastructure.Persistence;

namespace MoneyTracker.Infrastructure.Services
{
    // Stateless (JWT + refresh token) counterpart of LoginService/LoginOtpService, which depend on SignInManager cookies.
    public class TokenAuthService : ITokenAuthService
    {
        private const string InvalidCredentials = "Invalid email or password.";
        private const string LockedOut = "Your account is temporarily locked. Try again later.";
        private const string SessionExpired = ServiceMessages.SessionExpired;
        private static readonly TimeSpan RotationGrace = TimeSpan.FromSeconds(10);

        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IVerificationCodeService _verificationCodeService;
        private readonly IEmailSenderService _emailSenderService;
        private readonly IEmailTemplateRenderer _emailTemplates;
        private readonly IAuthAuditService _authAuditService;
        private readonly IErrorLogService _errorLogService;
        private readonly IRefreshTokenRepository _refreshTokens;
        private readonly ITokenService _tokenService;

        public TokenAuthService(
            UserManager<ApplicationUser> userManager,
            IVerificationCodeService verificationCodeService,
            IEmailSenderService emailSenderService,
            IEmailTemplateRenderer emailTemplates,
            IAuthAuditService authAuditService,
            IErrorLogService errorLogService,
            IRefreshTokenRepository refreshTokens,
            ITokenService tokenService)
        {
            _userManager = userManager;
            _verificationCodeService = verificationCodeService;
            _emailSenderService = emailSenderService;
            _emailTemplates = emailTemplates;
            _authAuditService = authAuditService;
            _errorLogService = errorLogService;
            _refreshTokens = refreshTokens;
            _tokenService = tokenService;
        }

        public async Task<OperationResult<TokenLoginResultDto>> LoginAsync(
            string email, string password, RequestContextDto context, CancellationToken cancellationToken = default)
        {
            var normalizedEmail = email.Trim().ToLowerInvariant();
            var masked = MaskEmail(normalizedEmail);

            var user = await _userManager.FindByEmailAsync(normalizedEmail);
            if (user is null)
            {
                BurnPasswordHash(password);
                await FailAsync(context, AuthAuditConstants.LoginPassword, "UserNotFound", masked, null, null, cancellationToken);
                return OperationResult<TokenLoginResultDto>.Fail(InvalidCredentials);
            }

            if (await _userManager.IsLockedOutAsync(user))
            {
                await FailAsync(context, AuthAuditConstants.LoginPassword, "LockedOut", masked, user.Id, user.TenantId, cancellationToken);
                return OperationResult<TokenLoginResultDto>.Fail(LockedOut);
            }

            if (!await _userManager.CheckPasswordAsync(user, password))
            {
                await _userManager.AccessFailedAsync(user);
                var lockedNow = await _userManager.IsLockedOutAsync(user);
                await FailAsync(context, AuthAuditConstants.LoginPassword, lockedNow ? "LockedOutAfterFailure" : "InvalidPassword", masked, user.Id, user.TenantId, cancellationToken);
                return OperationResult<TokenLoginResultDto>.Fail(lockedNow ? LockedOut : InvalidCredentials);
            }

            if (!await _userManager.IsEmailConfirmedAsync(user))
            {
                await FailAsync(context, AuthAuditConstants.LoginPassword, "EmailNotConfirmed", masked, user.Id, user.TenantId, cancellationToken);
                return OperationResult<TokenLoginResultDto>.Fail(ServiceMessages.EmailNotConfirmed);
            }

            // The user turned two-step verification off in their profile: the password alone completes the login.
            if (!user.TwoFactorEnabled)
            {
                await _userManager.ResetAccessFailedCountAsync(user);
                var tokens = (await IssueTokensAsync(user, context, cancellationToken))!;
                await AuditAsync(context, AuthAuditConstants.LoginPasswordWithoutOtp, true, null, masked, user.Id, user.TenantId, cancellationToken);
                return OperationResult<TokenLoginResultDto>.Ok(new TokenLoginResultDto { Tokens = tokens });
            }

            return await IssueOtpAsync(user, masked, context, AuthAuditConstants.LoginPassword, cancellationToken);
        }

        public async Task<OperationResult<AuthTokensDto>> VerifyOtpAsync(
            string challengeToken, string code, RequestContextDto context, CancellationToken cancellationToken = default)
        {
            var user = await ResolveChallengeUserAsync(challengeToken);
            if (user is null)
            {
                await FailAsync(context, AuthAuditConstants.LoginOtpVerify, "SessionExpired", null, null, null, cancellationToken);
                return OperationResult<AuthTokensDto>.Fail(SessionExpired);
            }

            var masked = MaskEmail(user.Email);
            if (await _userManager.IsLockedOutAsync(user))
            {
                await FailAsync(context, AuthAuditConstants.LoginOtpVerify, "LockedOut", masked, user.Id, user.TenantId, cancellationToken);
                return OperationResult<AuthTokensDto>.Fail(LockedOut);
            }

            var cleanCode = code.Replace(" ", string.Empty).Replace("-", string.Empty);
            var verify = await _verificationCodeService.VerifyCodeAsync(user.Id, user.TenantId, AuthVerificationPurposes.LoginOtp, cleanCode);
            if (!verify.Success)
            {
                await _userManager.AccessFailedAsync(user);
                var lockedNow = await _userManager.IsLockedOutAsync(user);
                await FailAsync(context, AuthAuditConstants.LoginOtpVerify, lockedNow ? "LockedOutAfterOtpFailure" : "InvalidOrExpiredCode", masked, user.Id, user.TenantId, cancellationToken);
                return OperationResult<AuthTokensDto>.Fail(lockedNow ? LockedOut : "Invalid or expired verification code.");
            }

            await _userManager.ResetAccessFailedCountAsync(user);
            var tokens = (await IssueTokensAsync(user, context, cancellationToken))!;
            await AuditAsync(context, AuthAuditConstants.LoginOtpVerify, true, null, masked, user.Id, user.TenantId, cancellationToken);
            return OperationResult<AuthTokensDto>.Ok(tokens);
        }

        public async Task<OperationResult<TokenLoginResultDto>> ResendOtpAsync(
            string challengeToken, RequestContextDto context, CancellationToken cancellationToken = default)
        {
            var user = await ResolveChallengeUserAsync(challengeToken);
            if (user is null)
            {
                await FailAsync(context, AuthAuditConstants.LoginOtpResend, "SessionExpired", null, null, null, cancellationToken);
                return OperationResult<TokenLoginResultDto>.Fail(SessionExpired);
            }

            return await IssueOtpAsync(user, MaskEmail(user.Email), context, AuthAuditConstants.LoginOtpResend, cancellationToken);
        }

        public async Task<OperationResult<AuthTokensDto>> RefreshAsync(
            string refreshToken, RequestContextDto context, CancellationToken cancellationToken = default)
        {
            var stored = await _refreshTokens.GetByHashAsync(Hash(refreshToken), cancellationToken);
            if (stored is null)
            {
                await FailAsync(context, AuthAuditConstants.TokenRefresh, "UnknownToken", null, null, null, cancellationToken);
                return OperationResult<AuthTokensDto>.Fail(SessionExpired);
            }

            var now = DateTime.UtcNow;
            if (stored.RevokedAtUtc is not null)
            {
                // A rotated token replayed outside the grace window means it leaked: kill every session of the user.
                var withinGrace = stored.ReplacedByTokenHash is not null && now - stored.RevokedAtUtc.Value <= RotationGrace;
                if (!withinGrace)
                    await _refreshTokens.RevokeAllForUserAsync(stored.UserId, cancellationToken);
                await FailAsync(context, AuthAuditConstants.TokenRefresh, withinGrace ? "RotationRace" : "ReuseDetected", null, stored.UserId, stored.TenantId, cancellationToken);
                return OperationResult<AuthTokensDto>.Fail(SessionExpired);
            }

            var user = stored.ExpiresAtUtc <= now ? null : await _userManager.FindByIdAsync(stored.UserId.ToString());
            if (user is null || await _userManager.IsLockedOutAsync(user))
            {
                await FailAsync(context, AuthAuditConstants.TokenRefresh, user is null ? "ExpiredOrUserMissing" : "LockedOut", null, stored.UserId, stored.TenantId, cancellationToken);
                return OperationResult<AuthTokensDto>.Fail(SessionExpired);
            }

            var tokens = await IssueTokensAsync(user, context, cancellationToken, replacing: stored);
            if (tokens is null)
            {
                // Lost the atomic claim to a concurrent refresh with the same token.
                await FailAsync(context, AuthAuditConstants.TokenRefresh, "ConcurrentRefresh", null, user.Id, user.TenantId, cancellationToken);
                return OperationResult<AuthTokensDto>.Fail(SessionExpired);
            }

            await AuditAsync(context, AuthAuditConstants.TokenRefresh, true, null, MaskEmail(user.Email), user.Id, user.TenantId, cancellationToken);
            return OperationResult<AuthTokensDto>.Ok(tokens);
        }

        public async Task<OperationResult> LogoutAsync(
            string refreshToken, RequestContextDto context, CancellationToken cancellationToken = default)
        {
            var stored = await _refreshTokens.GetByHashAsync(Hash(refreshToken), cancellationToken);

            // Follow the rotation chain so a logout inside the grace window also kills the successor token.
            var current = stored;
            for (var hops = 0; current is not null && hops < 5; hops++)
            {
                if (current.RevokedAtUtc is null)
                {
                    current.RevokedAtUtc = DateTime.UtcNow;
                    await _refreshTokens.UpdateAsync(current, cancellationToken);
                }

                current = current.ReplacedByTokenHash is null
                    ? null
                    : await _refreshTokens.GetByHashAsync(current.ReplacedByTokenHash, cancellationToken);
            }

            await AuditAsync(context, AuthAuditConstants.Logout, true, null, null, stored?.UserId, stored?.TenantId, cancellationToken);
            return OperationResult.Ok();
        }

        private async Task<ApplicationUser?> ResolveChallengeUserAsync(string challengeToken)
        {
            var userId = _tokenService.ValidateChallengeToken(challengeToken);
            return userId is null ? null : await _userManager.FindByIdAsync(userId.Value.ToString());
        }

        private async Task<OperationResult<TokenLoginResultDto>> IssueOtpAsync(
            ApplicationUser user, string masked, RequestContextDto context, string action, CancellationToken ct)
        {
            var codeResult = await _verificationCodeService.IssueCodeAsync(
                user.Id, user.TenantId, AuthVerificationPurposes.LoginOtp,
                expiryMinutes: 10, resendCooldownSeconds: 60, maxAttempts: 3);

            if (!codeResult.Success || codeResult.Data is null)
            {
                await FailAsync(context, action, "OtpIssueFailed", masked, user.Id, user.TenantId, ct);
                return OperationResult<TokenLoginResultDto>.Fail(
                    string.IsNullOrEmpty(codeResult.Message) ? "Failed to issue verification code." : codeResult.Message);
            }

            var send = await _emailSenderService.SendAsync(user.Email!, _emailTemplates.Render(EmailTemplate.CodigoAcceso, new Dictionary<string, object?> { ["Code"] = codeResult.Data.Code, ["ExpiresAt"] = codeResult.Data.ExpiresAtUtc }));

            if (!send.Success)
            {
                await FailAsync(context, action, "OtpEmailSendFailed", masked, user.Id, user.TenantId, ct);
                // Provider error text stays in the logs; callers only get a fixed message.
                return OperationResult<TokenLoginResultDto>.Fail("Failed to send verification email.");
            }

            await AuditAsync(context, action, true, null, masked, user.Id, user.TenantId, ct);
            return OperationResult<TokenLoginResultDto>.Ok(new TokenLoginResultDto
            {
                ChallengeToken = _tokenService.CreateChallengeToken(user.Id).Token,
                OtpExpiresAtUtc = codeResult.Data.ExpiresAtUtc
            });
        }

        // Returns null only when rotating and another request already claimed the old token.
        private async Task<AuthTokensDto?> IssueTokensAsync(
            ApplicationUser user, RequestContextDto context, CancellationToken ct, RefreshToken? replacing = null)
        {
            var access = _tokenService.CreateAccessToken(user.Id, user.TenantId, user.Email, user.DisplayName);
            var raw = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(48));
            var now = DateTime.UtcNow;
            var refresh = new RefreshToken
            {
                UserId = user.Id,
                TenantId = user.TenantId,
                TokenHash = Hash(raw),
                CreatedAtUtc = now,
                ExpiresAtUtc = now.Add(_tokenService.RefreshTokenLifetime),
                CreatedByIp = Truncate(context.IpAddress, 64),
                UserAgent = Truncate(context.UserAgent, 256)
            };
            if (replacing is not null && !await _refreshTokens.TryRotateAsync(replacing.TokenHash, refresh.TokenHash, now, ct))
                return null;

            await _refreshTokens.AddAsync(refresh, ct);

            return new AuthTokensDto
            {
                AccessToken = access.Token,
                AccessTokenExpiresAtUtc = access.ExpiresAtUtc,
                RefreshToken = raw,
                RefreshTokenExpiresAtUtc = refresh.ExpiresAtUtc
            };
        }

        // Sequential on purpose: both services may share one scoped DbContext.
        private async Task FailAsync(RequestContextDto context, string action, string reason, string? masked, Guid? userId, Guid? tenantId, CancellationToken ct)
        {
            await _errorLogService.LogMessageAsync($"{action} failed: {reason}.", "Warning", "AuthFlow", ct);
            await AuditAsync(context, action, false, reason, masked, userId, tenantId, ct);
        }

        private Task AuditAsync(RequestContextDto context, string action, bool success, string? reason,
            string? masked, Guid? userId, Guid? tenantId, CancellationToken ct)
            => _authAuditService.LogAsync(new AuthAuditEntryDto
            {
                CreatedAtUtc = DateTime.UtcNow,
                Action = action,
                Outcome = success ? AuthAuditConstants.OutcomeSuccess : AuthAuditConstants.OutcomeFailure,
                FailureReason = reason,
                EmailMasked = masked,
                UserId = userId,
                TenantId = tenantId,
                IpAddress = context.IpAddress,
                UserAgent = context.UserAgent,
                HttpMethod = context.HttpMethod,
                Path = context.Path,
                TraceId = context.TraceId
            }, ct);

        // Equalizes response time between unknown and known emails (no account enumeration by timing).
        private static string? _dummyHash;

        private void BurnPasswordHash(string password)
        {
            var hasher = _userManager.PasswordHasher;
            if (hasher is null) return;
            var dummy = new ApplicationUser();
            _dummyHash ??= hasher.HashPassword(dummy, Guid.NewGuid().ToString("N"));
            hasher.VerifyHashedPassword(dummy, _dummyHash, password);
        }

        private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

        private static string? Truncate(string? value, int max) => value is { Length: > 0 } && value.Length > max ? value[..max] : value;

        private static string MaskEmail(string? email)
        {
            if (string.IsNullOrWhiteSpace(email)) return "***";
            var atIndex = email.IndexOf('@');
            return atIndex <= 1 ? "***" : $"{email[0]}***{email[(atIndex - 1)..]}";
        }
    }
}
