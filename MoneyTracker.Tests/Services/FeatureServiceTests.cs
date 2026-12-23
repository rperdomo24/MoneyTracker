using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Infrastructure.Persistence;
using MoneyTracker.Infrastructure.Services;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class FeatureServiceTests
    {
        private readonly ApplicationUser _owner = User("owner@test.local");
        private readonly ApplicationUser _member = User("member@test.local");
        private readonly ServiceProvider _services;

        public FeatureServiceTests()
        {
            var tenant = new Mock<ITenantContext>();
            var dbName = Guid.NewGuid().ToString();
            var services = new ServiceCollection();
            services.AddScoped(_ => tenant.Object);
            services.AddDbContext<MoneyTrackerDbContext>(o => o.UseInMemoryDatabase(dbName));
            _services = services.BuildServiceProvider();

            using var scope = _services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
            db.Users.AddRange(_owner, _member);
            db.SaveChanges();

            As(_owner).EnsureRolesAsync().GetAwaiter().GetResult();
        }

        private static ApplicationUser User(string email) =>
            new() { Id = Guid.NewGuid(), TenantId = Guid.NewGuid(), Email = email, UserName = email, EmailConfirmed = true };

        private FeatureService As(ApplicationUser user, string admins = "OWNER@test.local")
        {
            var current = new Mock<ICurrentUserService>();
            current.SetupGet(c => c.UserId).Returns(user.Id);
            return new FeatureService(_services.GetRequiredService<IServiceScopeFactory>(), current.Object,
                Options.Create(new ApplicationSettings { InvitationAdmins = admins }),
                NullLogger<FeatureService>.Instance);
        }

        [Fact]
        public async Task AiAnalysis_IsClosedToBasic_UntilAnAdminTurnsItOn()
        {
            (await As(_member).GetMineAsync()).Data!.Features.Should().NotContain(AppFeatures.AiAnalysis);

            (await As(_owner).SetAsync(_member.Id, AppFeatures.AiAnalysis, true)).Success.Should().BeTrue();

            (await As(_member).GetMineAsync()).Data!.Features.Should().Contain(AppFeatures.AiAnalysis);
        }

        [Fact]
        public async Task GetMineAsync_AdminHasEverything_BasicStartsWithNoExtras()
        {
            var admin = (await As(_owner).GetMineAsync()).Data!;
            admin.Role.Should().Be(AppRoles.Admin);
            admin.Features.Should().BeEquivalentTo(AppFeatures.All.Select(f => f.Key));
            (await As(_member).GetMineAsync()).Data!.Role.Should().Be(AppRoles.Basic);
            (await As(_member).GetMineAsync()).Data!.Features.Should().BeEmpty();
        }

        [Fact]
        public async Task SetAsync_OwnerGrantsAndRevokes_KeepingTheRow()
        {
            (await As(_owner).SetAsync(_member.Id, AppFeatures.SmsImport, true)).Success.Should().BeTrue();
            (await As(_member).GetMineAsync()).Data!.Features.Should().Equal(AppFeatures.SmsImport);
            (await As(_member).TenantHasAsync(_member.TenantId, AppFeatures.SmsImport)).Data.Should().BeTrue();
            (await As(_member).TenantHasAsync(_member.TenantId, AppFeatures.EmailImport)).Data.Should().BeFalse();

            (await As(_owner).SetAsync(_member.Id, AppFeatures.SmsImport, false)).Success.Should().BeTrue();
            (await As(_member).GetMineAsync()).Data!.Features.Should().BeEmpty();

            using var scope = _services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
            db.UserClaims.Should().ContainSingle(c => c.ClaimValue == "off");
        }

        [Fact]
        public async Task SetAsync_WhenCallerIsNotOwner_FailsAndGrantsNothing()
        {
            var result = await As(_member).SetAsync(_member.Id, AppFeatures.SmsImport, true);

            result.Message.Should().Be(OperationMessages.FeatureAdminOnly);
            (await As(_member).GetMineAsync()).Data!.Features.Should().BeEmpty();
            (await As(_member).ListUsersAsync()).Success.Should().BeFalse();
        }

        [Fact]
        public async Task EnsureRolesAsync_RunTwiceWithANewUnconfirmedAdminAddress_DoesNotPromoteOrDuplicate()
        {
            var squatter = User("late@test.local");
            squatter.EmailConfirmed = false;
            using (var scope = _services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
                db.Users.Add(squatter);
                db.SaveChanges();
            }
            var service = As(_owner, "owner@test.local,late@test.local");

            (await service.EnsureRolesAsync()).Success.Should().BeTrue();
            (await service.EnsureRolesAsync()).Success.Should().BeTrue();

            (await As(squatter).GetMineAsync()).Data!.Role.Should().Be(AppRoles.Basic);
            using var check = _services.CreateScope();
            var after = check.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
            after.Roles.Should().HaveCount(2);
            after.UserRoles.Should().HaveCount(3);
        }

        [Theory]
        [InlineData(AppRoles.Admin, false, true)]
        [InlineData(AppRoles.Basic, null, true)]
        [InlineData(AppRoles.Basic, false, false)]
        [InlineData("Other", null, false)]
        [InlineData("Other", true, true)]
        public void IsOn_SwitchWinsOverRole_ExceptForAdmin(string role, bool? userSwitch, bool expected) =>
            new AppFeature("x", AppRoles.Basic).IsOn(role, userSwitch).Should().Be(expected);

        [Fact]
        public async Task SetAsync_WhenFeatureIsUnknown_Fails() =>
            (await As(_owner).SetAsync(_member.Id, "everything", true)).Success.Should().BeFalse();
    }
}
