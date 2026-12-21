namespace MoneyTracker.Application.Interfaces
{
    // JWT creation/validation lives in the host; Application only sees this contract.
    public interface ITokenService
    {
        TimeSpan RefreshTokenLifetime { get; }
        (string Token, DateTime ExpiresAtUtc) CreateAccessToken(Guid userId, Guid tenantId, string? email, string? displayName);
        (string Token, DateTime ExpiresAtUtc) CreateChallengeToken(Guid userId);
        Guid? ValidateChallengeToken(string token);
    }
}
