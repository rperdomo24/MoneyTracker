using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Interfaces;
using MoneyTracker.Infrastructure.Jobs;
using MoneyTracker.Infrastructure.Persistence;
using Moq;

namespace MoneyTracker.Tests.Services
{
    // The success path needs ExecuteUpdate, which the in-memory provider lacks: it is checked against PostgreSQL.
    public class RecurringRegisterTests
    {
        private static async Task<(OperationResult Result, int Movements)> Register(int daysFromToday, decimal amount, int seenOffsetDays = 0)
        {
            var tenant = new Mock<ITenantContext>();
            tenant.SetupGet(t => t.TenantId).Returns(Guid.NewGuid());
            var name = Guid.NewGuid().ToString();
            await using var provider = new ServiceCollection()
                .AddSingleton(tenant.Object)
                .AddDbContext<MoneyTrackerDbContext>(o => o.UseInMemoryDatabase(name))
                .BuildServiceProvider();
            var today = new DateTime(2026, 12, 23);
            var next = DateTime.SpecifyKind(today.AddDays(daysFromToday).AddHours(12), DateTimeKind.Utc);
            using var scope = provider.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
            var account = new Account { Name = "a" };
            var category = new Category { Name = "c", Type = CategoryTypeEnum.Expense };
            db.AddRange(account, category);
            await db.SaveChangesAsync();
            var item = new RecurringTransaction { Name = "r", AccountId = account.Id, CategoryId = category.Id, NextDate = next };
            db.Add(item);
            await db.SaveChangesAsync();
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(today);
            var job = new RecurringTransactionGeneratorJob(Mock.Of<IRecurringTransactionRepository>(),
                provider.GetRequiredService<IServiceScopeFactory>(), tz.Object, Mock.Of<ILogger<RecurringTransactionGeneratorJob>>());

            var result = await job.RegisterAsync(item.Id, new(next.AddDays(seenOffsetDays), today, amount, account.Id, category.Id, null, null, null));
            return (result, await db.Transaction.CountAsync());
        }

        [Theory]
        [InlineData(1, 10, 0)]   // not due yet
        [InlineData(0, 10, -30)] // the user saw an older occurrence
        [InlineData(0, 0, 0)]    // no amount
        public async Task RegisterAsync_Rejects_AndCreatesNothing(int daysFromToday, int amount, int seenOffsetDays)
        {
            var (result, movements) = await Register(daysFromToday, amount, seenOffsetDays);

            result.Success.Should().BeFalse();
            movements.Should().Be(0);
        }
    }
}
