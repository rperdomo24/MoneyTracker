using FluentAssertions;
using Microsoft.AspNetCore.Identity;
using Moq;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Auth;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Interfaces;
using MoneyTracker.Infrastructure.Persistence;
using MoneyTracker.Infrastructure.Services;

namespace MoneyTracker.Tests.Services
{
    public class TokenAuthServiceTests
    {
        private static readonly RequestContextDto Ctx = new() { IpAddress = "1.2.3.4", UserAgent = "tests", HttpMethod = "POST", Path = "/x" };

        private readonly Mock<UserManager<ApplicationUser>> _users = new(
            Mock.Of<IUserStore<ApplicationUser>>(), null!, null!, null!, null!, null!, null!, null!, null!);
        private readonly Mock<IVerificationCodeService> _codes = new();
        private readonly Mock<IEmailSenderService> _email = new();
        private readonly Mock<IEmailTemplateRenderer> _templates = new();
        private readonly Mock<ITokenService> _tokens = new();
        private readonly Mock<IAuthAuditService> _audit = new();
        private readonly FakeRefreshTokenRepository _refresh = new();
        private readonly ApplicationUser _user = new() { Id = Guid.NewGuid(), TenantId = Guid.NewGuid(), Email = "jane@example.com", TwoFactorEnabled = true };
        private readonly TokenAuthService _sut;

        public TokenAuthServiceTests()
        {
            _users.Setup(x => x.FindByEmailAsync("jane@example.com")).ReturnsAsync(_user);
            _users.Setup(x => x.FindByIdAsync(_user.Id.ToString())).ReturnsAsync(_user);
            _users.Setup(x => x.IsLockedOutAsync(_user)).ReturnsAsync(false);
            _users.Setup(x => x.IsEmailConfirmedAsync(_user)).ReturnsAsync(true);
            _codes.Setup(x => x.IssueCodeAsync(_user.Id, _user.TenantId, It.IsAny<string>(), It.IsAny<int>(), It.IsAny<int>(), It.IsAny<int>()))
                .ReturnsAsync(OperationResult<VerificationCodeIssueDto>.Ok(new VerificationCodeIssueDto { Code = "123456", ExpiresAtUtc = DateTime.UtcNow.AddMinutes(10) }));
            _templates.Setup(x => x.Render(It.IsAny<EmailTemplate>(), It.IsAny<IReadOnlyDictionary<string, object?>>()))
                .Returns(new RenderedEmail("Asunto", "<p>html</p>", "texto"));
            _email.Setup(x => x.SendAsync(It.IsAny<string>(), It.IsAny<RenderedEmail>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(OperationResult.Ok());
            _tokens.SetupGet(x => x.RefreshTokenLifetime).Returns(TimeSpan.FromDays(30));
            _tokens.Setup(x => x.CreateAccessToken(_user.Id, _user.TenantId, _user.Email, _user.DisplayName)).Returns(("access", DateTime.UtcNow.AddMinutes(15)));
            _tokens.Setup(x => x.CreateChallengeToken(_user.Id)).Returns(("challenge", DateTime.UtcNow.AddMinutes(10)));
            _tokens.Setup(x => x.ValidateChallengeToken("challenge")).Returns(_user.Id);

            _sut = new TokenAuthService(_users.Object, _codes.Object, _email.Object, _templates.Object,
                _audit.Object, Mock.Of<IErrorLogService>(), _refresh, _tokens.Object);
        }

        [Fact]
        public async Task LoginAsync_WithValidPassword_SendsOtpAndReturnsChallenge()
        {
            _users.Setup(x => x.CheckPasswordAsync(_user, "pw")).ReturnsAsync(true);

            var result = await _sut.LoginAsync("Jane@Example.com", "pw", Ctx);

            result.Success.Should().BeTrue();
            result.Data!.ChallengeToken.Should().Be("challenge");
            _email.Verify(x => x.SendAsync("jane@example.com", It.Is<RenderedEmail>(e => e.Subject == "Asunto"), It.IsAny<CancellationToken>()), Times.Once);
            _templates.Verify(x => x.Render(EmailTemplate.CodigoAcceso, It.Is<IReadOnlyDictionary<string, object?>>(v => (string?)v["Code"] == "123456" && v["ExpiresAt"] is DateTime)), Times.Once);
        }

        [Fact]
        public async Task LoginAsync_WithWrongPassword_FailsAndCountsFailure()
        {
            _users.Setup(x => x.CheckPasswordAsync(_user, "bad")).ReturnsAsync(false);

            var result = await _sut.LoginAsync("jane@example.com", "bad", Ctx);

            result.Success.Should().BeFalse();
            result.Message.Should().Be("Invalid email or password.");
            _users.Verify(x => x.AccessFailedAsync(_user), Times.Once);
            _email.Verify(x => x.SendAsync(It.IsAny<string>(), It.IsAny<RenderedEmail>(), It.IsAny<CancellationToken>()), Times.Never);
        }

        [Fact]
        public async Task LoginAsync_WithUnconfirmedEmail_Fails()
        {
            _users.Setup(x => x.CheckPasswordAsync(_user, "pw")).ReturnsAsync(true);
            _users.Setup(x => x.IsEmailConfirmedAsync(_user)).ReturnsAsync(false);

            var result = await _sut.LoginAsync("jane@example.com", "pw", Ctx);

            result.Success.Should().BeFalse();
            result.Message.Should().Contain("confirmation");
        }

        [Fact]
        public async Task LoginAsync_WithTwoFactorOff_ReturnsTokensWithoutAskingForACode()
        {
            _user.TwoFactorEnabled = false;
            _users.Setup(x => x.CheckPasswordAsync(_user, "pw")).ReturnsAsync(true);

            var result = await _sut.LoginAsync("jane@example.com", "pw", Ctx);

            result.Success.Should().BeTrue();
            result.Data!.Tokens!.AccessToken.Should().Be("access");
            result.Data.ChallengeToken.Should().BeEmpty();
            _refresh.Items.Should().ContainSingle();
            _refresh.Items[0].TokenHash.Should().NotBe(result.Data.Tokens.RefreshToken);
            _users.Verify(x => x.ResetAccessFailedCountAsync(_user), Times.Once);
            _codes.Verify(x => x.IssueCodeAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<int>(), It.IsAny<int>(), It.IsAny<int>()), Times.Never);
            _email.Verify(x => x.SendAsync(It.IsAny<string>(), It.IsAny<RenderedEmail>(), It.IsAny<CancellationToken>()), Times.Never);
            _audit.Verify(x => x.LogAsync(It.Is<AuthAuditEntryDto>(e => e.Action == "LoginPasswordWithoutOtp" && e.Outcome == "Success"), It.IsAny<CancellationToken>()), Times.Once);
        }

        [Fact]
        public async Task LoginAsync_WithTwoFactorOn_StillReturnsAChallengeAndNoTokens()
        {
            _users.Setup(x => x.CheckPasswordAsync(_user, "pw")).ReturnsAsync(true);

            var result = await _sut.LoginAsync("jane@example.com", "pw", Ctx);

            result.Data!.Tokens.Should().BeNull();
            result.Data.ChallengeToken.Should().Be("challenge");
            _refresh.Items.Should().BeEmpty();
        }

        [Fact]
        public async Task LoginAsync_WithTwoFactorOff_StillRejectsAWrongPassword()
        {
            _user.TwoFactorEnabled = false;
            _users.Setup(x => x.CheckPasswordAsync(_user, "bad")).ReturnsAsync(false);

            var result = await _sut.LoginAsync("jane@example.com", "bad", Ctx);

            result.Success.Should().BeFalse();
            result.Data.Should().BeNull();
            _refresh.Items.Should().BeEmpty();
            _users.Verify(x => x.AccessFailedAsync(_user), Times.Once);
        }

        [Fact]
        public async Task LoginAsync_WithTwoFactorOff_StillRequiresAConfirmedEmail()
        {
            _user.TwoFactorEnabled = false;
            _users.Setup(x => x.CheckPasswordAsync(_user, "pw")).ReturnsAsync(true);
            _users.Setup(x => x.IsEmailConfirmedAsync(_user)).ReturnsAsync(false);

            var result = await _sut.LoginAsync("jane@example.com", "pw", Ctx);

            result.Success.Should().BeFalse();
            _refresh.Items.Should().BeEmpty();
        }

        [Fact]
        public async Task LoginAsync_WithTwoFactorOff_StillRejectsALockedOutUser()
        {
            _user.TwoFactorEnabled = false;
            _users.Setup(x => x.IsLockedOutAsync(_user)).ReturnsAsync(true);

            var result = await _sut.LoginAsync("jane@example.com", "pw", Ctx);

            result.Success.Should().BeFalse();
            _refresh.Items.Should().BeEmpty();
        }

        [Fact]
        public async Task VerifyOtpAsync_WithValidCode_IssuesTokensAndStoresOnlyHash()
        {
            _codes.Setup(x => x.VerifyCodeAsync(_user.Id, _user.TenantId, It.IsAny<string>(), "123456")).ReturnsAsync(OperationResult.Ok());

            var result = await _sut.VerifyOtpAsync("challenge", "123-456", Ctx);

            result.Success.Should().BeTrue();
            result.Data!.AccessToken.Should().Be("access");
            _refresh.Items.Should().ContainSingle();
            _refresh.Items[0].TokenHash.Should().NotBe(result.Data.RefreshToken);
            _users.Verify(x => x.ResetAccessFailedCountAsync(_user), Times.Once);
        }

        [Fact]
        public async Task VerifyOtpAsync_WithInvalidChallenge_FailsAsExpired()
        {
            var result = await _sut.VerifyOtpAsync("garbage", "123456", Ctx);

            result.Success.Should().BeFalse();
            result.Message.Should().Contain("Session expired");
        }

        [Fact]
        public async Task VerifyOtpAsync_WithWrongCode_FailsAndCountsFailure()
        {
            _codes.Setup(x => x.VerifyCodeAsync(_user.Id, _user.TenantId, It.IsAny<string>(), It.IsAny<string>())).ReturnsAsync(OperationResult.Fail("nope"));

            var result = await _sut.VerifyOtpAsync("challenge", "000000", Ctx);

            result.Success.Should().BeFalse();
            _refresh.Items.Should().BeEmpty();
            _users.Verify(x => x.AccessFailedAsync(_user), Times.Once);
        }

        [Fact]
        public async Task RefreshAsync_WithValidToken_RotatesAndRevokesOld()
        {
            var raw = await LoginAndGetRefreshAsync();

            var result = await _sut.RefreshAsync(raw, Ctx);

            result.Success.Should().BeTrue();
            result.Data!.RefreshToken.Should().NotBe(raw);
            _refresh.Items.Should().HaveCount(2);
            _refresh.Items[0].RevokedAtUtc.Should().NotBeNull();
            _refresh.Items[0].ReplacedByTokenHash.Should().Be(_refresh.Items[1].TokenHash);
        }

        [Fact]
        public async Task RefreshAsync_WithUnknownToken_Fails()
        {
            var result = await _sut.RefreshAsync("unknown", Ctx);

            result.Success.Should().BeFalse();
        }

        [Fact]
        public async Task RefreshAsync_ReplayingRotatedTokenAfterGrace_RevokesAllSessions()
        {
            var raw = await LoginAndGetRefreshAsync();
            (await _sut.RefreshAsync(raw, Ctx)).Success.Should().BeTrue();
            _refresh.Items[0].RevokedAtUtc = DateTime.UtcNow.AddMinutes(-5);

            var replay = await _sut.RefreshAsync(raw, Ctx);

            replay.Success.Should().BeFalse();
            _refresh.Items.Should().OnlyContain(x => x.RevokedAtUtc != null);
        }

        [Fact]
        public async Task LogoutAsync_RevokesToken()
        {
            var raw = await LoginAndGetRefreshAsync();

            var result = await _sut.LogoutAsync(raw, Ctx);

            result.Success.Should().BeTrue();
            _refresh.Items[0].RevokedAtUtc.Should().NotBeNull();
            (await _sut.RefreshAsync(raw, Ctx)).Success.Should().BeFalse();
        }

        [Fact]
        public async Task RefreshAsync_WhenAtomicClaimIsLost_FailsAndStoresNoNewToken()
        {
            var raw = await LoginAndGetRefreshAsync();
            _refresh.LoseNextClaim = true;

            var result = await _sut.RefreshAsync(raw, Ctx);

            result.Success.Should().BeFalse();
            _refresh.Items.Should().ContainSingle();
        }

        [Fact]
        public async Task LogoutAsync_WithRotatedToken_AlsoRevokesSuccessor()
        {
            var raw = await LoginAndGetRefreshAsync();
            (await _sut.RefreshAsync(raw, Ctx)).Success.Should().BeTrue();

            await _sut.LogoutAsync(raw, Ctx);

            _refresh.Items.Should().OnlyContain(x => x.RevokedAtUtc != null);
        }

        private async Task<string> LoginAndGetRefreshAsync()
        {
            _codes.Setup(x => x.VerifyCodeAsync(_user.Id, _user.TenantId, It.IsAny<string>(), It.IsAny<string>())).ReturnsAsync(OperationResult.Ok());
            var verified = await _sut.VerifyOtpAsync("challenge", "123456", Ctx);
            return verified.Data!.RefreshToken;
        }

        private sealed class FakeRefreshTokenRepository : IRefreshTokenRepository
        {
            public List<RefreshToken> Items { get; } = [];

            public Task<RefreshToken?> GetByHashAsync(string tokenHash, CancellationToken cancellationToken = default)
                => Task.FromResult(Items.FirstOrDefault(x => x.TokenHash == tokenHash));

            public Task AddAsync(RefreshToken token, CancellationToken cancellationToken = default)
            {
                Items.Add(token);
                return Task.CompletedTask;
            }

            public bool LoseNextClaim { get; set; }

            public Task UpdateAsync(RefreshToken token, CancellationToken cancellationToken = default) => Task.CompletedTask;

            public Task<bool> TryRotateAsync(string oldTokenHash, string newTokenHash, DateTime nowUtc, CancellationToken cancellationToken = default)
            {
                var old = Items.FirstOrDefault(x => x.TokenHash == oldTokenHash && x.RevokedAtUtc == null);
                if (old is null || LoseNextClaim) return Task.FromResult(false);
                old.RevokedAtUtc = nowUtc;
                old.ReplacedByTokenHash = newTokenHash;
                return Task.FromResult(true);
            }

            public Task RevokeAllForUserAsync(Guid userId, CancellationToken cancellationToken = default)
            {
                foreach (var t in Items.Where(x => x.UserId == userId && x.RevokedAtUtc == null))
                    t.RevokedAtUtc = DateTime.UtcNow;
                return Task.CompletedTask;
            }
        }
    }
}
