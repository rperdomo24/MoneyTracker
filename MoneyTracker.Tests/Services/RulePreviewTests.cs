using FluentAssertions;
using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Rules;
using MoneyTracker.Domain.Interfaces;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class RulePreviewTests
    {
        private readonly Mock<ITransactionRuleRepository> _rules = new();
        private readonly Mock<ITransactionRepository> _transactions = new();

        private TransactionRuleService Service()
        {
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            return new TransactionRuleService(_rules.Object, _transactions.Object, tz.Object, Mock.Of<ILogger<TransactionRuleService>>());
        }

        [Fact]
        public async Task Preview_CountsOnlyMovementsThatWouldChange_AndWritesNothing()
        {
            var rule = new TransactionRule
            {
                Id = 1,
                ApplyToHistorical = true,
                Conditions = [new TransactionRuleCondition { Field = RuleConditionField.Name, Operator = RuleConditionOperator.Contains, Value = "wal" }],
                Actions = [new TransactionRuleAction { ActionType = RuleActionType.SetCategory, CategoryId = 5 }]
            };
            _rules.Setup(x => x.GetByIdWithDetailsAsync(1)).ReturnsAsync(rule);
            _transactions.Setup(x => x.GetAllAsync()).ReturnsAsync(
            [
                new Transaction { Id = 1, Name = "Walmart", CategoryId = 9 },
                new Transaction { Id = 2, Name = "Walmart", CategoryId = 5 },
                new Transaction { Id = 3, Name = "Cine", CategoryId = 9 }
            ]);

            var result = await Service().PreviewAsync(1);

            result.Success.Should().BeTrue();
            result.Data!.Count.Should().Be(1);
            result.Data.Sample.Should().ContainSingle(s => s.TransactionId == 1);
            _transactions.Verify(x => x.UpdateAsync(It.IsAny<Transaction>()), Times.Never);
        }

        [Fact]
        public async Task Rules_LeaveTransfersAndOpeningBalancesAlone()
        {
            var rule = new TransactionRule
            {
                Id = 1,
                ApplyToHistorical = true,
                Actions = [new TransactionRuleAction { ActionType = RuleActionType.SetCategory, CategoryId = 5 }]
            };
            Transaction Neutral(int id, string code) => new() { Id = id, Name = "t", CategoryId = 9, Category = new Category { SystemCategoryCode = code } };
            var transfer = Neutral(1, SystemCategoryCodes.TransferOut);
            var opening = Neutral(2, SystemCategoryCodes.InitialBalanceIncome);
            _rules.Setup(x => x.GetByIdWithDetailsAsync(1)).ReturnsAsync(rule);
            _rules.Setup(x => x.GetEnabledRulesAsync()).ReturnsAsync([rule]);
            _transactions.Setup(x => x.GetAllAsync()).ReturnsAsync([transfer, opening]);
            _transactions.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(transfer);

            var applied = await Service().ApplyRuleAsync(1);
            await Service().ApplyRulesToNewTransactionAsync(1);

            applied.Data.Should().Be(0);
            _transactions.Verify(x => x.UpdateAsync(It.IsAny<Transaction>()), Times.Never);
        }

        [Fact]
        public async Task Preview_UnknownRule_Fails()
        {
            var result = await Service().PreviewAsync(99);

            result.Success.Should().BeFalse();
        }
    }
}
