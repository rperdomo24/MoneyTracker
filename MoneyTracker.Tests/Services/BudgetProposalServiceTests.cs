using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Budgets;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Account;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Interfaces;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class BudgetProposalServiceTests
    {
        private static readonly Category Salary = new() { Id = 1, Name = "Salario", Type = CategoryTypeEnum.Income };
        private static readonly Category Food = new() { Id = 2, Name = "Comida", Type = CategoryTypeEnum.Expense };
        private static readonly Category Insurance = new() { Id = 3, Name = "Seguro", Type = CategoryTypeEnum.Expense };

        private static Transaction Move(Category category, int month, decimal amount, int day = 2) =>
            new() { Category = category, CategoryId = category.Id, Date = new DateTime(2026, month, day), Amount = category.Type == CategoryTypeEnum.Income ? amount : -amount };

        private static BudgetProposalService Service(params Transaction[] moves)
        {
            var transactions = new Mock<ITransactionRepository>();
            transactions.Setup(r => r.GetFilteredAsync(It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync([.. moves]);
            var categories = new Mock<ICategoryRepository>();
            categories.Setup(r => r.GetAllAsync()).ReturnsAsync([Salary, Food, Insurance]);
            var accounts = new Mock<IAccountRepository>();
            accounts.Setup(r => r.GetAllAsync()).ReturnsAsync([new Account { Type = AccountType.Credit, Balance = -200 }]);
            var budgets = new Mock<IBudgetService>();
            budgets.Setup(s => s.GetMonthlyWithUsageAsync(2026, 12, 0)).ReturnsAsync(OperationResult<List<BudgetWithUsageDto>>.Ok([]));
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(t => t.GetLocalTimeInConfiguredTimeZone()).Returns(new DateTime(2026, 12, 28));
            tz.Setup(t => t.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            tz.Setup(t => t.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            return new BudgetProposalService(transactions.Object, categories.Object, accounts.Object, budgets.Object, tz.Object, NullLogger<BudgetProposalService>.Instance);
        }

        [Fact]
        public async Task GetAsync_UsesSteadyIncomeTypicalSpendAndSpreadsWhatIsNotMonthly()
        {
            var result = await Service(
                Move(Salary, 9, 1000), Move(Salary, 10, 1000), Move(Salary, 11, 1100),
                Move(Food, 9, 300), Move(Food, 10, 310), Move(Food, 11, 500),
                Move(Insurance, 10, 90)).GetAsync();

            var proposal = result.Data!;
            proposal.MonthsUsed.Should().Be(3);
            proposal.Income.Should().Be(1000);
            proposal.IncomeIsEstimate.Should().BeFalse();
            proposal.CardDebt.Should().Be(200);
            proposal.Lines.Single(l => l.CategoryId == 2).Should().Match<BudgetProposalLineDto>(l => l.Proposed == 310 && !l.NonMonthly && l.CanCreate);
            proposal.Lines.Single(l => l.CategoryId == 3).Should().Match<BudgetProposalLineDto>(l => l.Proposed == 30 && l.NonMonthly);
        }

        [Fact]
        public async Task GetAsync_WithOnlyALateStartedMonth_Fails()
        {
            var result = await Service(Move(Food, 11, 50, day: 20)).GetAsync();

            result.Success.Should().BeFalse();
        }
    }
}
