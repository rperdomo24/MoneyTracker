using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.DTOs.Calendar;
using MoneyTracker.Application.DTOs.Loans;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Enums.Loans;
using MoneyTracker.Infrastructure.Persistence;
using MoneyTracker.Infrastructure.Persistence.Repositories;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class QaDateQueryTests
    {
        private static readonly Guid Tenant = Guid.NewGuid();

        private static ServiceProvider Provider()
        {
            var tenant = new Mock<ITenantContext>();
            tenant.SetupGet(t => t.TenantId).Returns(Tenant);
            var name = Guid.NewGuid().ToString();
            return new ServiceCollection()
                .AddSingleton(tenant.Object)
                .AddDbContext<MoneyTrackerDbContext>(o => o.UseInMemoryDatabase(name))
                .BuildServiceProvider();
        }

        [Fact]
        public async Task GetDueAsync_IncludesAnItemDatedTodayAtNoon_ButNotTomorrow()
        {
            await using var provider = Provider();
            using (var scope = provider.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
                var account = new Account { Name = "a" };
                var category = new Category { Name = "c", Type = CategoryTypeEnum.Expense };
                db.AddRange(account, category);
                await db.SaveChangesAsync();
                foreach (var day in new[] { 23, 24 })
                    db.Add(new RecurringTransaction { Name = $"d{day}", AccountId = account.Id, CategoryId = category.Id, NextDate = new DateTime(2026, 12, day, 12, 0, 0, DateTimeKind.Utc) });
                await db.SaveChangesAsync();
            }

            var repository = new RecurringTransactionRepository(provider.GetRequiredService<IServiceScopeFactory>(), Mock.Of<ILogger<RecurringTransactionRepository>>());

            (await repository.GetDueAsync(new DateTime(2026, 12, 23, 9, 0, 0))).Select(r => r.Name).Should().Equal("d23");
        }

        [Fact]
        public async Task CardStatementUnpaid_CountsOpeningDebtAndPayments_NotNewCharges()
        {
            await using var provider = Provider();
            using (var scope = provider.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();
                var account = new Account { Name = "visa" };
                var opening = new Category { Name = "o", Type = CategoryTypeEnum.Expense, SystemCategoryCode = SystemCategoryCodes.InitialBalanceExpense };
                var other = new Category { Name = "f", Type = CategoryTypeEnum.Expense };
                db.AddRange(account, opening, other);
                await db.SaveChangesAsync();
                Transaction Tx(decimal amount, int day, Category category) => new()
                    { Name = "t", Amount = amount, AccountId = account.Id, CategoryId = category.Id, Date = new DateTime(2026, 12, day, 0, 0, 0, DateTimeKind.Utc) };
                db.AddRange(Tx(-200m, 23, opening), Tx(50m, 23, other), Tx(-30m, 20, other));
                await db.SaveChangesAsync();

                var repository = new TransactionRepository(provider.GetRequiredService<IServiceScopeFactory>(), Mock.Of<ILogger<TransactionRepository>>(), provider.GetRequiredService<ITenantContext>());

                (await repository.GetCardStatementUnpaidAsync(account.Id, new DateTime(2026, 12, 16, 0, 0, 0, DateTimeKind.Utc))).Should().Be(150m);
            }
        }

        [Fact]
        public async Task CalendarEvents_KeepTheStoredDayOfALoanInstallment()
        {
            var accounts = new Mock<IAccountService>();
            accounts.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<AccountDto>>.Fail("x"));
            var recurring = new Mock<IRecurringTransactionService>();
            recurring.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<Application.DTOs.RecurringTransactions.RecurringTransactionDto>>.Fail("x"));
            var reminders = new Mock<ICalendarReminderService>();
            reminders.Setup(x => x.GetByMonthAsync(2027, 2)).ReturnsAsync(OperationResult<List<CalendarReminderDto>>.Fail("x"));
            var goals = new Mock<ISavingsGoalService>();
            goals.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<Application.DTOs.Goals.SavingsGoalDto>>.Fail("x"));
            var loans = new Mock<ILoanService>();
            loans.Setup(x => x.GetAllAsync()).ReturnsAsync(OperationResult<List<LoanDto>>.Ok(
            [
                new LoanDto
                {
                    Status = LoanStatus.Active, ContactName = "Juan",
                    Installments = [new LoanInstallmentDto { InstallmentNumber = 1, DueDate = new DateTime(2027, 2, 21, 0, 0, 0, DateTimeKind.Utc) }]
                }
            ]));
            // El Salvador: converting the stored midnight would land on the 20th.
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d.AddHours(-6));
            var service = new CalendarService(accounts.Object, recurring.Object, loans.Object, goals.Object, reminders.Object,
                Mock.Of<ITransactionService>(), tz.Object, Mock.Of<ILogger<CalendarService>>());

            var events = (await service.GetMonthEventsAsync(2027, 2)).Data!;

            events.Keys.Should().Equal(21);
        }
    }
}
