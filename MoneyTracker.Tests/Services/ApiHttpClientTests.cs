using System.Net;
using System.Text;
using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using MoneyTracker.ApiClient;
using MoneyTracker.ApiClient.Services;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Enums.Account;

namespace MoneyTracker.Tests.Services
{
    public class ApiHttpClientTests
    {
        private readonly Guid _userId = Guid.NewGuid();
        private readonly Guid _tenantId = Guid.NewGuid();
        private HttpRequestMessage? _lastRequest;
        private string? _lastBody;

        private ApiHttpClient Create(Func<HttpRequestMessage, HttpResponseMessage> respond, bool signedIn = true)
        {
            var user = new Mock<ICurrentUserService>();
            user.SetupGet(x => x.UserId).Returns(signedIn ? _userId : null);
            var tenant = new Mock<ITenantContext>();
            tenant.SetupGet(x => x.TenantId).Returns(signedIn ? _tenantId : null);
            var tokens = new Mock<ITokenService>();
            tokens.Setup(x => x.CreateAccessToken(_userId, _tenantId, null)).Returns(("signed-token", DateTime.UtcNow.AddMinutes(1)));

            var handler = new StubHandler(req =>
            {
                _lastRequest = req;
                _lastBody = req.Content?.ReadAsStringAsync().Result;
                return respond(req);
            });
            var http = new HttpClient(handler) { BaseAddress = new Uri("http://api.test/api/v1/") };
            return new ApiHttpClient(http, user.Object, tenant.Object, tokens.Object, NullLogger<ApiHttpClient>.Instance);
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
