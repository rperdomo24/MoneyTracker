using System.Security.Claims;
using Microsoft.AspNetCore.Components.Authorization;
using MoneyTracker.ApiClient;
using MoneyTracker.ApiClient.Services;

namespace MoneyTracker.UI.Services.Auth
{
    // Returns the API access token of the current browser session, refreshing it shortly before it expires.
    public sealed class SessionAccessTokenProvider(
        SessionTokenStore store,
        IHttpContextAccessor accessor,
        AuthenticationStateProvider authState,
        IServiceProvider services,
        ILogger<SessionAccessTokenProvider> logger) : IAccessTokenProvider
    {
        private static readonly TimeSpan RefreshWindow = TimeSpan.FromSeconds(60);

        public async Task<string?> GetAccessTokenAsync(CancellationToken cancellationToken = default)
        {
            var sid = await GetSessionIdAsync();
            var session = store.Get(sid);
            if (session is null) return null;
            if (session.AccessExpiresUtc - DateTime.UtcNow > RefreshWindow) return session.AccessToken;

            await session.Gate.WaitAsync(cancellationToken);
            try
            {
                // Another caller may have refreshed while we waited.
                if (session.AccessExpiresUtc - DateTime.UtcNow > RefreshWindow) return session.AccessToken;

                var result = await services.GetRequiredService<ApiAuthClient>().RefreshAsync(session.RefreshToken);
                if (result.Success && result.Data is not null)
                {
                    session.Update(result.Data);
                    return session.AccessToken;
                }

                // Outage: keep the session and let this call fail; anything else means the refresh token is dead.
                if (result.Message != ApiHttpClient.Unavailable)
                {
                    logger.LogInformation("Session refresh rejected; dropping session.");
                    store.Remove(sid);
                }
                return null;
            }
            finally
            {
                session.Gate.Release();
            }
        }

        private async Task<string?> GetSessionIdAsync()
        {
            var sid = accessor.HttpContext?.User.FindFirstValue(SessionTokenStore.SessionIdClaim);
            if (sid is not null) return sid;

            try
            {
                return (await authState.GetAuthenticationStateAsync()).User.FindFirstValue(SessionTokenStore.SessionIdClaim);
            }
            catch (InvalidOperationException)
            {
                return null; // outside a Razor render (no authentication state available)
            }
        }
    }
}
