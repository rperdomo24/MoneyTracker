namespace MoneyTracker.Application.DTOs.Auth
{
    // Password step always requires OTP; the challenge token replaces the 2FA cookie for stateless clients.
    public class TokenLoginResultDto
    {
        public string ChallengeToken { get; init; } = string.Empty;
        public DateTime OtpExpiresAtUtc { get; init; }
    }
}
