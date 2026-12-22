using System.Net;
using System.Text;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using MoneyTracker.ApiClient;
using MoneyTracker.ApiClient.Services;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Domain.Enums.Account;

namespace MoneyTracker.Tests.Services
{
    public class ApiHttpClientTests
    {
        private HttpRequestMessage? _lastRequest;
        private string? _lastBody;

        private ApiHttpClient Create(Func<HttpRequestMessage, HttpResponseMessage> respond, bool signedIn = true)
        {
            var tokens = new Mock<IAccessTokenProvider>();
            tokens.Setup(x => x.GetAccessTokenAsync(It.IsAny<CancellationToken>())).ReturnsAsync(signedIn ? "signed-token" : null);

            var handler = new StubHandler(req =>
            {
                _lastRequest = req;
                _lastBody = req.Content?.ReadAsStringAsync().Result;
                return respond(req);
            });
            var http = new HttpClient(handler) { BaseAddress = new Uri("http://api.test/api/v1/") };
            return new ApiHttpClient(http, tokens.Object, NullLogger<ApiHttpClient>.Instance);
        }

        private static HttpResponseMessage Json(HttpStatusCode code, string json) =>
            new(code) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

        [Fact]
        public async Task GetAsync_OnSuccess_ReturnsDataAndDecodedMessage()
        {
            var api = Create(_ =>
            {
                var r = Json(HttpStatusCode.OK, "[{\"id\":7,\"name\":\"Cash\",\"type\":\"Checking\"}]");
                r.Headers.Add(ApiHttpClient.MessageHeader, Uri.EscapeDataString("Loaded 1 account"));
                return r;
            });

            var result = await api.GetAsync<List<AccountDto>>("accounts");

            result.Success.Should().BeTrue();
            result.Message.Should().Be("Loaded 1 account");
            result.Data.Should().ContainSingle().Which.Should().Match<AccountDto>(a => a.Id == 7 && a.Name == "Cash" && a.Type == AccountType.Checking);
            _lastRequest!.Headers.Authorization!.Parameter.Should().Be("signed-token");
        }

        [Fact]
        public async Task SendAsync_NoContent_ReturnsOkWithoutBody()
        {
            var api = Create(_ => new HttpResponseMessage(HttpStatusCode.NoContent));

            var result = await api.SendAsync(HttpMethod.Delete, "accounts/1");

            result.Success.Should().BeTrue();
        }

        [Fact]
        public async Task SendAsync_ProblemDetails_ReturnsFailWithServerDetail()
        {
            var api = Create(_ => Json(HttpStatusCode.BadRequest, "{\"title\":\"Bad Request\",\"detail\":\"Account name is required.\"}"));

            var result = await api.SendAsync<bool>(HttpMethod.Post, "accounts", new AccountDto());

            result.Success.Should().BeFalse();
            result.Message.Should().Be("Account name is required.");
        }

        [Fact]
        public async Task SendAsync_Unauthorized_ReturnsSessionExpired()
        {
            var api = Create(_ => new HttpResponseMessage(HttpStatusCode.Unauthorized));

            var result = await api.GetAsync<List<AccountDto>>("accounts");

            result.Success.Should().BeFalse();
            result.Message.Should().Be(ApiHttpClient.SessionExpired);
        }

        [Fact]
        public async Task SendAsync_WhenApiIsDown_ReturnsGenericUnavailableWithoutThrowing()
        {
            var api = Create(_ => throw new HttpRequestException("connection refused"));

            var result = await api.GetAsync<List<AccountDto>>("accounts");

            result.Success.Should().BeFalse();
            result.Message.Should().Be(ApiHttpClient.Unavailable);
        }

        [Fact]
        public async Task SendAsync_WhenNotSignedIn_SendsNoAuthorizationHeader()
        {
            var api = Create(_ => Json(HttpStatusCode.OK, "[]"), signedIn: false);

            await api.GetAsync<List<AccountDto>>("accounts");

            _lastRequest!.Headers.Authorization.Should().BeNull();
        }

        [Fact]
        public async Task SendAsync_UnauthorizedWithDetail_ReturnsServerMessage()
        {
            var api = Create(_ => Json(HttpStatusCode.Unauthorized, "{\"title\":\"Unauthorized\",\"detail\":\"Invalid email or password.\"}"));

            var result = await api.SendAsync(HttpMethod.Post, "auth/login", new { });

            result.Success.Should().BeFalse();
            result.Message.Should().Be("Invalid email or password.");
        }

        [Fact]
        public async Task SendAsync_Anonymous_SkipsTokenButSendsExtraHeaders()
        {
            var api = Create(_ => Json(HttpStatusCode.OK, "{}"));

            await api.SendAsync(HttpMethod.Post, "auth/login", new { }, new Dictionary<string, string> { ["X-Forwarded-For"] = "203.0.113.9" }, anonymous: true);

            _lastRequest!.Headers.Authorization.Should().BeNull();
            _lastRequest.Headers.GetValues("X-Forwarded-For").Should().ContainSingle("203.0.113.9");
        }

        [Fact]
        public async Task SendForBytesAsync_ReturnsBodyOnSuccessAndDetailOnFailure()
        {
            var ok = await Create(_ => new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent([1, 2, 3]) })
                .SendForBytesAsync(HttpMethod.Post, "reports/loans/pdf", new { });
            var bad = await Create(_ => Json(HttpStatusCode.BadRequest, "{\"detail\":\"Too many rows.\"}"))
                .SendForBytesAsync(HttpMethod.Post, "reports/loans/pdf", new { });

            ok.Data.Should().Equal(1, 2, 3);
            bad.Success.Should().BeFalse();
            bad.Message.Should().Be("Too many rows.");
        }

        [Fact]
        public async Task AuthClient_ForwardsClientIpAndUserAgentWithoutToken()
        {
            var api = Create(_ => Json(HttpStatusCode.OK, "{\"challengeToken\":\"c\",\"otpExpiresAtUtc\":\"2026-01-01T00:00:00Z\"}"));
            var context = new DefaultHttpContext();
            context.Connection.RemoteIpAddress = System.Net.IPAddress.Parse("203.0.113.9");
            context.Request.Headers.UserAgent = "TestBrowser/1.0";
            var client = new ApiAuthClient(api, new HttpContextAccessor { HttpContext = context });

            var result = await client.LoginAsync("a@b.c", "pw");

            result.Data!.ChallengeToken.Should().Be("c");
            _lastRequest!.Headers.Authorization.Should().BeNull();
            _lastRequest.Headers.GetValues("X-Forwarded-For").Should().ContainSingle("203.0.113.9");
            _lastRequest.Headers.UserAgent.ToString().Should().Contain("TestBrowser");
        }

        [Fact]
        public async Task SendAsync_SerializesEnumsAsStrings()
        {
            var api = Create(_ => new HttpResponseMessage(HttpStatusCode.NoContent));

            await api.SendAsync(HttpMethod.Post, "accounts", new AccountDto { Name = "X", Type = AccountType.Savings });

            _lastBody.Should().Contain("\"type\":\"Savings\"");
        }

        [Fact]
        public void Url_SkipsNullsAndUsesInvariantFormats()
        {
            var url = ApiHttpClient.Url("x", ("a", 1.5m), ("b", true), ("c", null), ("d", new DateTime(2026, 1, 2, 3, 4, 5, DateTimeKind.Unspecified)), ("e", new DateOnly(2026, 3, 4)));

            url.Should().Be("x?a=1.5&b=true&d=2026-01-02T03%3A04%3A05.0000000&e=2026-03-04");
        }

        [Fact]
        public async Task CalendarProxy_MapsDayTotalsToTuples()
        {
            var api = Create(_ => Json(HttpStatusCode.OK, "{\"3\":{\"income\":10.5,\"expense\":4}}"));
            var calendar = new ApiCalendarService(api);

            var result = await calendar.GetMonthDayTotalsAsync(2026, 1);

            result.Success.Should().BeTrue();
            result.Data![3].Should().Be((10.5m, 4m));
        }

        [Fact]
        public async Task AccountProxy_UpdateUsesIdInRoute()
        {
            var api = Create(_ => new HttpResponseMessage(HttpStatusCode.NoContent));
            var accounts = new ApiAccountService(api);

            var result = await accounts.UpdateAsync(new AccountDto { Id = 42, Name = "Y" });

            result.Success.Should().BeTrue();
            _lastRequest!.Method.Should().Be(HttpMethod.Put);
            _lastRequest.RequestUri!.AbsolutePath.Should().Be("/api/v1/accounts/42");
        }

        private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
        {
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
                => Task.FromResult(respond(request));
        }
    }
}
