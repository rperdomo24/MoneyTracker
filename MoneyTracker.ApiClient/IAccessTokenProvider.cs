namespace MoneyTracker.ApiClient;

// Supplies the bearer token of the signed-in user; null means "call anonymously" (login, register, ...).
public interface IAccessTokenProvider
{
    Task<string?> GetAccessTokenAsync(CancellationToken cancellationToken = default);
}
