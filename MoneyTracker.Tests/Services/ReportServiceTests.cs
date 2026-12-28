using FluentAssertions;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.DTOs.Reports;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.CardBenefits;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Enums.Transaction;
using MoneyTracker.Domain.Interfaces;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class ReportServiceTests
    {
        private readonly Mock<ITransactionRepository> _transactionRepo = new();
        private readonly Mock<ICardBenefitRepository> _cardBenefitRepo = new();
        private readonly Mock<ITimeZoneService> _timeZoneService = new();
        private readonly Mock<IAiReportCacheRepository> _aiReportCacheRepo = new();
        private readonly Mock<IAiRangeReportCacheRepository> _aiRangeReportCacheRepo = new();
        private readonly Mock<IAiCallLogRepository> _aiCallLogRepo = new();
        private readonly Mock<IAiTrainingDataRepository> _aiTrainingDataRepo = new();

        private ReportService CreateService()
            => new ReportService(
                _transactionRepo.Object,
                _cardBenefitRepo.Object,
                _timeZoneService.Object,
                NullLogger<ReportService>.Instance,
                Options.Create(new GoogleAiSettings()),
                _aiReportCacheRepo.Object,
                _aiRangeReportCacheRepo.Object,
                _aiCallLogRepo.Object,
                _aiTrainingDataRepo.Object);

        private void SetupTimeZone()
        {
            _timeZoneService.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>()))
                .Returns((DateTime d) => d);
            _timeZoneService.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>()))
                .Returns((DateTime d) => d);
        }

        private static Category ExpenseCategory(int id = 1, string name = "Food")
            => new() { Id = id, Name = name, Type = CategoryTypeEnum.Expense };

        private static Category IncomeCategory(int id = 10, string name = "Salary")
            => new() { Id = id, Name = name, Type = CategoryTypeEnum.Income };

        private static Account MakeAccount(int id = 1, string name = "Visa", string? bank = "BankX")
            => new() { Id = id, Name = name, BankName = bank, Type = MoneyTracker.Domain.Enums.Account.AccountType.Credit };

        [Fact]
        public async Task GetRangeAiAnalysisAsync_WhenTheAiIsUnavailable_FailsAndCachesNothing()
        {
            SetupTimeZone();

            var result = await CreateService().GetRangeAiAnalysisAsync(new DateRangeReportDto { From = new(2026, 10, 1), To = new(2026, 10, 31) }, forceRefresh: true);

            result.Success.Should().BeFalse();
            _aiRangeReportCacheRepo.Verify(x => x.UpsertAsync(It.IsAny<DateOnly>(), It.IsAny<DateOnly>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetMonthlyReportAsync_EmptyMonth_ReturnsSummaryWithZeros()
        {
            SetupTimeZone();
            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(new List<Transaction>());
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<CardBenefit>());

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 1 });

            result.Success.Should().BeTrue();
            result.Data!.Summary.TotalExpenses.Should().Be(0);
            result.Data.Summary.TotalIncome.Should().Be(0);
            result.Data.Transactions.Should().BeEmpty();
        }

        [Fact]
        public async Task GetMonthlyReportAsync_WithTransactions_CalculatesSummaryCorrectly()
        {
            SetupTimeZone();
            var account = MakeAccount();
            var expenseCat = ExpenseCategory();
            var incomeCat = IncomeCategory();

            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "Supermarket", Amount = -50m, Date = new DateTime(2026, 5, 3), Category = expenseCat, CategoryId = expenseCat.Id, Account = account, AccountId = account.Id, PaymentMethod = PaymentMethodEnum.CreditCard },
                new() { Id = 2, Name = "Restaurant", Amount = -30m, Date = new DateTime(2026, 5, 10), Category = expenseCat, CategoryId = expenseCat.Id, Account = account, AccountId = account.Id, PaymentMethod = PaymentMethodEnum.Cash },
                new() { Id = 3, Name = "Salary", Amount = 1000m, Date = new DateTime(2026, 5, 1), Category = incomeCat, CategoryId = incomeCat.Id, Account = account, AccountId = account.Id }
            };

            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<CardBenefit>());

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 5 });

            result.Success.Should().BeTrue();
            var summary = result.Data!.Summary;
            summary.TotalExpenses.Should().Be(80m);
            summary.TotalIncome.Should().Be(1000m);
            summary.FinalBalance.Should().Be(920m);
            summary.TotalCard.Should().Be(50m);
            summary.TotalCash.Should().Be(30m);
            summary.TransactionCount.Should().Be(3);
        }

        [Fact]
        public async Task GetMonthlyReportAsync_WithBenefitRules_CalculatesEstimatedBenefit()
        {
            SetupTimeZone();
            var account = MakeAccount(id: 1);
            var cat = ExpenseCategory(id: 5, name: "Groceries");

            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "Supermarket", Amount = -100m, Date = new DateTime(2026, 5, 3), Category = cat, CategoryId = cat.Id, Account = account, AccountId = account.Id, PaymentMethod = PaymentMethodEnum.CreditCard }
            };

            var benefits = new List<CardBenefit>
            {
                new() { Id = 1, AccountId = 1, Account = account, Name = "5% Groceries", BenefitType = BenefitType.Cashback, BenefitRate = 0.05m, CategoryId = cat.Id, IsActive = true }
            };

            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(benefits);

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 5 });

            result.Success.Should().BeTrue();
            var cardSummary = result.Data!.CardSummary.First();
            cardSummary.EstimatedBenefit.Should().Be(5m);
        }

        [Fact]
        public async Task GetMonthlyReportAsync_SameCardOnSeveralTransactions_ReturnsOneRowAndAppliesCapOnce()
        {
            SetupTimeZone();
            var cat = ExpenseCategory(id: 5, name: "Groceries");
            // AsNoTracking gives each transaction its own Account instance for the same card.
            Transaction Buy(int id, decimal amount) => new() { Id = id, Name = "Super", Amount = amount, Date = new DateTime(2026, 5, id), Category = cat, CategoryId = cat.Id, Account = MakeAccount(id: 1), AccountId = 1, PaymentMethod = PaymentMethodEnum.CreditCard };
            var transactions = new List<Transaction> { Buy(1, -100m), Buy(2, -100m) };
            var benefits = new List<CardBenefit>
            {
                new() { Id = 1, AccountId = 1, Account = MakeAccount(id: 1), Name = "5% Groceries", BenefitType = BenefitType.Cashback, BenefitRate = 0.05m, CategoryId = cat.Id, MaxMonthlyCap = 8m, IsActive = true }
            };
            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(benefits);

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 5 });

            result.Success.Should().BeTrue();
            var card = result.Data!.CardSummary.Should().ContainSingle().Subject;
            card.TransactionCount.Should().Be(2);
            card.TotalSpent.Should().Be(200m);
            card.EstimatedBenefit.Should().Be(8m);
        }

        [Fact]
        public async Task GetMonthlyReportAsync_CashAndBankAccounts_AreNotListedAsCards()
        {
            SetupTimeZone();
            var cat = ExpenseCategory(id: 5, name: "Groceries");
            var cash = MakeAccount(id: 2, name: "Cash");
            cash.Type = MoneyTracker.Domain.Enums.Account.AccountType.Cash;
            var bank = MakeAccount(id: 3, name: "Checking");
            bank.Type = MoneyTracker.Domain.Enums.Account.AccountType.Bank;
            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "A", Amount = -10m, Date = new DateTime(2026, 5, 1), Category = cat, CategoryId = cat.Id, Account = MakeAccount(id: 1), AccountId = 1, PaymentMethod = PaymentMethodEnum.CreditCard },
                new() { Id = 2, Name = "B", Amount = -30m, Date = new DateTime(2026, 5, 2), Category = cat, CategoryId = cat.Id, Account = cash, AccountId = 2, PaymentMethod = PaymentMethodEnum.Cash },
                new() { Id = 3, Name = "C", Amount = -5m, Date = new DateTime(2026, 5, 3), Category = cat, CategoryId = cat.Id, Account = bank, AccountId = 3, PaymentMethod = PaymentMethodEnum.DebitCard }
            };
            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<CardBenefit>());

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 5 });

            result.Data!.CardSummary.Select(c => c.AccountId).Should().Equal(1);
            result.Data.Summary.TotalExpenses.Should().Be(45m);
        }

        [Fact]
        public async Task GetMonthlyReportAsync_Transactions_OrderByLocalDayThenNewestNotByTimeOfDay()
        {
            SetupTimeZone();
            var cat = ExpenseCategory(id: 5, name: "Groceries");
            Transaction Tx(int id, DateTime date) => new() { Id = id, Name = $"T{id}", Amount = -1m, Date = date, Category = cat, CategoryId = cat.Id, Account = MakeAccount(id: 1), AccountId = 1 };
            // Imported rows keep their real time, manual ones sit at local midnight: the later-registered manual row must still lead its day.
            var transactions = new List<Transaction>
            {
                Tx(1, new DateTime(2026, 5, 2, 16, 38, 45)),
                Tx(2, new DateTime(2026, 5, 2)),
                Tx(3, new DateTime(2026, 5, 1, 23, 0, 0))
            };
            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<CardBenefit>());

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 5 });

            result.Data!.Transactions.Select(t => t.Id).Should().Equal(2, 1, 3);
        }

        [Fact]
        public async Task GetMonthlyReportAsync_TwoCards_ReturnsOneRowPerCard()
        {
            SetupTimeZone();
            var cat = ExpenseCategory(id: 5, name: "Groceries");
            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "A", Amount = -10m, Date = new DateTime(2026, 5, 1), Category = cat, CategoryId = cat.Id, Account = MakeAccount(id: 1, name: "Visa"), AccountId = 1, PaymentMethod = PaymentMethodEnum.CreditCard },
                new() { Id = 2, Name = "B", Amount = -30m, Date = new DateTime(2026, 5, 2), Category = cat, CategoryId = cat.Id, Account = MakeAccount(id: 2, name: "Master"), AccountId = 2, PaymentMethod = PaymentMethodEnum.CreditCard }
            };
            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<CardBenefit>());

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 5 });

            result.Data!.CardSummary.Select(c => c.AccountId).Should().Equal(2, 1);
        }

        [Fact]
        public async Task GetRangeReportAsync_EmptyRange_ReturnsSummaryWithZeros()
        {
            SetupTimeZone();
            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(new List<Transaction>());

            var filter = new DateRangeReportFilterDto
            {
                From = new DateOnly(2026, 6, 1),
                To = new DateOnly(2026, 6, 30)
            };

            var result = await CreateService().GetRangeReportAsync(filter);

            result.Success.Should().BeTrue();
            result.Data!.Summary.TotalExpenses.Should().Be(0);
            result.Data.Summary.TotalIncome.Should().Be(0);
            result.Data.Transactions.Should().BeEmpty();
            _cardBenefitRepo.Verify(x => x.GetAllAsync(), Times.Never);
        }

        [Fact]
        public async Task GetRangeReportAsync_WithTransactions_CalculatesIncomeAndExpenses()
        {
            SetupTimeZone();
            var account = MakeAccount();
            var expenseCat = ExpenseCategory();
            var incomeCat = IncomeCategory();

            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "Hotel", Amount = -300m, Date = new DateTime(2026, 6, 26), Category = expenseCat, CategoryId = expenseCat.Id, Account = account, AccountId = account.Id, PaymentMethod = PaymentMethodEnum.CreditCard },
                new() { Id = 2, Name = "Groceries", Amount = -50m, Date = new DateTime(2026, 6, 28), Category = expenseCat, CategoryId = expenseCat.Id, Account = account, AccountId = account.Id, PaymentMethod = PaymentMethodEnum.Cash },
                new() { Id = 3, Name = "Encomienda income", Amount = 200m, Date = new DateTime(2026, 6, 27), Category = incomeCat, CategoryId = incomeCat.Id, Account = account, AccountId = account.Id }
            };

            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);

            var filter = new DateRangeReportFilterDto
            {
                From = new DateOnly(2026, 6, 25),
                To = new DateOnly(2026, 7, 5)
            };

            var result = await CreateService().GetRangeReportAsync(filter);

            result.Success.Should().BeTrue();
            var summary = result.Data!.Summary;
            summary.TotalExpenses.Should().Be(350m);
            summary.TotalIncome.Should().Be(200m);
            summary.FinalBalance.Should().Be(-150m);
            summary.TransactionCount.Should().Be(3);
        }

        [Fact]
        public async Task GetRangeReportAsync_WithCategoryFilter_ReturnsOnlyMatchingCategories()
        {
            SetupTimeZone();
            var account = MakeAccount();
            var foodCat = ExpenseCategory(id: 1, name: "Food");
            var travelCat = ExpenseCategory(id: 2, name: "Travel");

            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "Restaurant", Amount = -40m, Date = new DateTime(2026, 6, 26), Category = foodCat, CategoryId = foodCat.Id, Account = account, AccountId = account.Id },
                new() { Id = 2, Name = "Flight", Amount = -500m, Date = new DateTime(2026, 6, 25), Category = travelCat, CategoryId = travelCat.Id, Account = account, AccountId = account.Id },
                new() { Id = 3, Name = "Hotel", Amount = -200m, Date = new DateTime(2026, 6, 27), Category = travelCat, CategoryId = travelCat.Id, Account = account, AccountId = account.Id }
            };

            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);

            var filter = new DateRangeReportFilterDto
            {
                From = new DateOnly(2026, 6, 25),
                To = new DateOnly(2026, 7, 5),
                CategoryNames = new List<string> { "Travel" }
            };

            var result = await CreateService().GetRangeReportAsync(filter);

            result.Success.Should().BeTrue();
            result.Data!.Transactions.Should().HaveCount(2);
            result.Data.Transactions.Should().OnlyContain(t => t.CategoryName == "Travel");
            result.Data.Summary.TotalExpenses.Should().Be(700m);
        }

        [Fact]
        public async Task GetRangeReportAsync_WithEmptyCategoryFilter_ReturnsAllCategories()
        {
            SetupTimeZone();
            var account = MakeAccount();
            var foodCat = ExpenseCategory(id: 1, name: "Food");
            var travelCat = ExpenseCategory(id: 2, name: "Travel");

            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "Restaurant", Amount = -40m, Date = new DateTime(2026, 6, 26), Category = foodCat, CategoryId = foodCat.Id, Account = account, AccountId = account.Id },
                new() { Id = 2, Name = "Flight", Amount = -500m, Date = new DateTime(2026, 6, 25), Category = travelCat, CategoryId = travelCat.Id, Account = account, AccountId = account.Id }
            };

            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);

            var filter = new DateRangeReportFilterDto
            {
                From = new DateOnly(2026, 6, 25),
                To = new DateOnly(2026, 7, 5),
                CategoryNames = new List<string>()
            };

            var result = await CreateService().GetRangeReportAsync(filter);

            result.Success.Should().BeTrue();
            result.Data!.Transactions.Should().HaveCount(2);
        }

        [Fact]
        public async Task GetRangeReportAsync_ExcludesTransfers()
        {
            SetupTimeZone();
            var account = MakeAccount();
            var expenseCat = ExpenseCategory();
            var transferCat = new Category { Id = 99, Name = "Transfer", Type = CategoryTypeEnum.Transfer };

            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "Lunch", Amount = -20m, Date = new DateTime(2026, 6, 26), Category = expenseCat, CategoryId = expenseCat.Id, Account = account, AccountId = account.Id },
                new() { Id = 2, Name = "Transfer out", Amount = -500m, Date = new DateTime(2026, 6, 26), Category = transferCat, CategoryId = transferCat.Id, Account = account, AccountId = account.Id, TransferPairId = 99 }
            };

            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);

            var filter = new DateRangeReportFilterDto
            {
                From = new DateOnly(2026, 6, 25),
                To = new DateOnly(2026, 7, 5)
            };

            var result = await CreateService().GetRangeReportAsync(filter);

            result.Success.Should().BeTrue();
            result.Data!.Transactions.Should().HaveCount(1);
            result.Data.Transactions.First().Name.Should().Be("Lunch");
        }

        [Fact]
        public async Task GetMonthlyReportAsync_WrongCardUsed_GeneratesRecommendation()
        {
            SetupTimeZone();
            var usedAccount = MakeAccount(id: 1, name: "Basic Card", bank: "BankA");
            var betterAccount = MakeAccount(id: 2, name: "Rewards Card", bank: "BankB");
            var cat = ExpenseCategory(id: 5, name: "Groceries");

            var transactions = new List<Transaction>
            {
                new() { Id = 1, Name = "Supermarket", Amount = -200m, Date = new DateTime(2026, 5, 3), Category = cat, CategoryId = cat.Id, Account = usedAccount, AccountId = usedAccount.Id, PaymentMethod = PaymentMethodEnum.CreditCard }
            };

            var benefits = new List<CardBenefit>
            {
                new() { Id = 1, AccountId = 1, Account = usedAccount, Name = "1% Basic", BenefitType = BenefitType.Cashback, BenefitRate = 0.01m, CategoryId = cat.Id, IsActive = true },
                new() { Id = 2, AccountId = 2, Account = betterAccount, Name = "5% Groceries", BenefitType = BenefitType.Cashback, BenefitRate = 0.05m, CategoryId = cat.Id, IsActive = true }
            };

            _transactionRepo.Setup(x => x.GetFilteredAsync(
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(),
                It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(transactions);
            _cardBenefitRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(benefits);

            var result = await CreateService().GetMonthlyReportAsync(new MonthlyReportFilterDto { Year = 2026, Month = 5 });

            result.Success.Should().BeTrue();
            var recs = result.Data!.Recommendations;
            recs.Should().NotBeEmpty();
            recs.First().Type.Should().Be(RecommendationType.WrongCardUsed);
            recs.First().EstimatedLoss.Should().Be(8m); // (0.05 - 0.01) * 200 = 8
            recs.First().SuggestedCard.Should().Be("Rewards Card");
        }
    }
}
