using System.Net;
using System.Security.Claims;
using System.Text;
using FluentAssertions;
using Microsoft.AspNetCore.Components.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using MoneyTracker.ApiClient;
using MoneyTracker.ApiClient.Services;
using MoneyTracker.Application.DTOs.Auth;
using MoneyTracker.UI.Services.Auth;

namespace MoneyTracker.Tests.Services
{
    public class SessionAccessTokenProviderTests
    {
        private readonly SessionTokenStore _store = new();
        private int _refreshCalls;

        private static AuthTokensDto Tokens(string access, TimeSpan accessLife) => new()
        {
            AccessToken = access,
            AccessTokenExpiresAtUtc = DateTime.UtcNow.Add(accessLife),
            RefreshToken = "refresh-" + access,
            RefreshTokenExpiresAtUtc = DateTime.UtcNow.AddDays(30)
        };

        private SessionAccessTokenProvider Create(string sid, Func<HttpResponseMessage> refreshResponse)
        {
            var http = new HttpClient(new StubHandler(() => { _refreshCalls++; return refreshResponse(); })) { BaseAddress = new Uri("http://api.test/api/v1/") };
            var noToken = new Mock<IAccessTokenProvider>();
            var api = new ApiHttpClient(http, noToken.Object, NullLogger<ApiHttpClient>.Instance);
            var accessor = new HttpContextAccessor
            {
                HttpContext = new DefaultHttpContext
                {
                    User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(SessionTokenStore.SessionIdClaim, sid)], "test"))
                }
            };
            var services = new ServiceCollection()
                .AddSingleton(new ApiAuthClient(api, accessor))
                .BuildServiceProvider();
            return new SessionAccessTokenProvider(_store, accessor, new Mock<AuthenticationStateProvider>().Object, services, NullLogger<SessionAccessTokenProvider>.Instance);
        }

        private static HttpResponseMessage Json(HttpStatusCode code, string json) =>
            new(code) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

        [Fact]
        public async Task ValidToken_IsReturnedWithoutCallingApi()
        {
            var sid = _store.Create(Tokens("a1", TimeSpan.FromMinutes(10)));
            var provider = Create(sid, () => throw new InvalidOperationException("must not refresh"));

            (await provider.GetAccessTokenAsync()).Should().Be("a1");
            _refreshCalls.Should().Be(0);
        }

        [Fact]
        public async Task ExpiringToken_IsRefreshedAndStored()
        {
            var sid = _store.Create(Tokens("a1", TimeSpan.FromSeconds(5)));
            var fresh = $"{{\"accessToken\":\"a2\",\"accessTokenExpiresAtUtc\":\"{DateTime.UtcNow.AddMinutes(15):O}\",\"refreshToken\":\"r2\",\"refreshTokenExpiresAtUtc\":\"{DateTime.UtcNow.AddDays(30):O}\"}}";
            var provider = Create(sid, () => Json(HttpStatusCode.OK, fresh));

            (await provider.GetAccessTokenAsync()).Should().Be("a2");
            (await provider.GetAccessTokenAsync()).Should().Be("a2");
            _refreshCalls.Should().Be(1);
            _store.Get(sid)!.RefreshToken.Should().Be("r2");
        }

        [Fact]
        public async Task RejectedRefresh_DropsSessionAndReturnsNull()
        {
            var sid = _store.Create(Tokens("a1", TimeSpan.FromSeconds(5)));
            var provider = Create(sid, () => Json(HttpStatusCode.Unauthorized, "{\"detail\":\"Session expired. Please sign in again.\"}"));

            (await provider.GetAccessTokenAsync()).Should().BeNull();
            _store.Get(sid).Should().BeNull();
        }

        [Fact]
        public async Task ApiOutageDuringRefresh_KeepsSession()
        {
            var sid = _store.Create(Tokens("a1", TimeSpan.FromSeconds(5)));
            var provider = Create(sid, () => throw new HttpRequestException("down"));

            (await provider.GetAccessTokenAsync()).Should().BeNull();
            _store.Get(sid).Should().NotBeNull();
        }

        [Fact]
        public async Task UnknownSession_ReturnsNull()
        {
            var provider = Create("missing", () => throw new InvalidOperationException());

            (await provider.GetAccessTokenAsync()).Should().BeNull();
        }

        private sealed class StubHandler(Func<HttpResponseMessage> respond) : HttpMessageHandler
        {
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
                => Task.FromResult(respond());
        }
    }
}
