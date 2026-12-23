using FluentAssertions;
using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Common.Extensions;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Interfaces;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class NeutralTotalsTests
    {
        [Theory]
        [InlineData(SystemCategoryCodes.InitialBalanceIncome, true)]
        [InlineData(SystemCategoryCodes.BalanceAdjustmentExpense, true)]
        [InlineData(SystemCategoryCodes.PaymentReceived, true)]
        [InlineData(SystemCategoryCodes.UncategorizedExpense, false)]
        [InlineData(null, false)]
        public void IsNeutral_CoversTransfersOpeningBalancesAndAdjustments(string? code, bool expected)
            => SystemCategoryCodes.IsNeutral(code).Should().Be(expected);

        [Fact]
        public void OpeningBalance_IsNotIncome_ButStillAddsMoney()
        {
            var opening = new TransactionDto
            {
                Amount = 500m,
                Category = new CategoryDto { Type = CategoryTypeEnum.Income, SystemCategoryCode = SystemCategoryCodes.InitialBalanceIncome }
            };

            opening.IsIncome().Should().BeFalse();
            opening.IsExpense().Should().BeFalse();
            opening.GetSignedAmount().Should().Be(500m);
        }

        [Fact]
        public async Task MonthlyReport_IgnoresOpeningBalance()
        {
            static Transaction Tx(int id, decimal amount, CategoryTypeEnum type, string? code = null) => new()
            {
                Id = id, Name = "t", Amount = amount, Date = new DateTime(2026, 3, 2), CategoryId = id,
                Category = new Category { Id = id, Name = code ?? "Salary", Type = type, SystemCategoryCode = code }
            };
            var tz = new Mock<ITimeZoneService>();
            tz.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            var transactions = new Mock<ITransactionRepository>();
            transactions.Setup(x => x.GetFilteredAsync(It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync([Tx(1, 300m, CategoryTypeEnum.Income), Tx(2, 500m, CategoryTypeEnum.Income, SystemCategoryCodes.InitialBalanceIncome)]);
            var benefits = new Mock<ICardBenefitRepository>();
            benefits.Setup(x => x.GetAllAsync()).ReturnsAsync([]);
            var service = new ReportService(transactions.Object, benefits.Object, tz.Object, Mock.Of<ILogger<ReportService>>(),
                Microsoft.Extensions.Options.Options.Create(new MoneyTracker.Application.Constants.Configuration.GoogleAiSettings()),
                Mock.Of<IAiReportCacheRepository>(), Mock.Of<IAiRangeReportCacheRepository>(), Mock.Of<IAiCallLogRepository>(), Mock.Of<IAiTrainingDataRepository>());

            var report = (await service.GetMonthlyReportAsync(new() { Year = 2026, Month = 3 })).Data!;

            report.Summary.TotalIncome.Should().Be(300m);
            report.IncomeCategorySummary.Should().ContainSingle();
        }

        [Theory]
        // Cut 15 / pay 5, on 23 Dec: the 15 Dec statement is unpaid, so it is due 5 Jan; once paid, 5 Feb.
        [InlineData(15, 5, "2026-12-23", 50, "2027-01-05")]
        [InlineData(15, 5, "2026-12-23", 0, "2027-02-05")]
        // Unpaid and already late: the missed date stays.
        [InlineData(15, 5, "2027-01-10", 50, "2027-01-05")]
        // On the cut day the statement is still open.
        [InlineData(15, 5, "2026-12-15", 0, "2027-01-05")]
        [InlineData(5, 25, "2026-12-23", 10, "2026-12-25")]
        public void CardSchedule_NextPaymentDate(int cut, int pay, string today, int unpaid, string expected)
            => CardSchedule.NextPaymentDate(cut, pay, DateOnly.Parse(today), unpaid).Should().Be(DateOnly.Parse(expected));

        [Fact]
        public void CardSchedule_WithoutPaymentDay_HasNoDate()
            => CardSchedule.NextPaymentDate(15, null, new DateOnly(2026, 12, 23), 10).Should().BeNull();
    }
}
