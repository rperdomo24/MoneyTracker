using System.Collections.Concurrent;
using MoneyTracker.Application.DTOs.Auth;

namespace MoneyTracker.UI.Services.Auth
{
    // Holds each signed-in browser session's API tokens server-side (the cookie only carries the session id).
    // shortcut: in-memory, so a UI restart signs everyone out and a second UI instance is not supported; use a shared store to scale out.
    public sealed class SessionTokenStore
    {
        public const string SessionIdClaim = "sid";

        private readonly ConcurrentDictionary<string, Session> _sessions = new();

        public string Create(AuthTokensDto tokens)
        {
            var now = DateTime.UtcNow;
            foreach (var (id, s) in _sessions)
                if (s.RefreshExpiresUtc <= now) _sessions.TryRemove(id, out _);

            var sid = Guid.NewGuid().ToString("N");
            _sessions[sid] = new Session(tokens);
            return sid;
        }

        public Session? Get(string? sid) => sid is not null && _sessions.TryGetValue(sid, out var s) ? s : null;

        public void Remove(string? sid)
        {
            if (sid is not null) _sessions.TryRemove(sid, out _);
        }

        public sealed class Session(AuthTokensDto tokens)
        {
            public SemaphoreSlim Gate { get; } = new(1, 1);
            public string AccessToken { get; private set; } = tokens.AccessToken;
            public DateTime AccessExpiresUtc { get; private set; } = tokens.AccessTokenExpiresAtUtc;
            public string RefreshToken { get; private set; } = tokens.RefreshToken;
            public DateTime RefreshExpiresUtc { get; private set; } = tokens.RefreshTokenExpiresAtUtc;

            public void Update(AuthTokensDto t)
            {
                AccessToken = t.AccessToken;
                AccessExpiresUtc = t.AccessTokenExpiresAtUtc;
                RefreshToken = t.RefreshToken;
                RefreshExpiresUtc = t.RefreshTokenExpiresAtUtc;
            }
        }
    }
}
