namespace MoneyTracker.Application.DTOs.Auth
{
    // With two-step verification on, the password step returns a challenge token (it replaces the 2FA cookie for stateless
    // clients). With it off, the user's own preference, the password step returns the tokens and there is no challenge.
    public class TokenLoginResultDto
    {
        public string ChallengeToken { get; init; } = string.Empty;
        public DateTime OtpExpiresAtUtc { get; init; }
        public AuthTokensDto? Tokens { get; init; }
    }
}
