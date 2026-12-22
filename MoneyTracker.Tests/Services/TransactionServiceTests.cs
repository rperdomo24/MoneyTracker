using FluentAssertions;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Account;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Enums.Filters;
using MoneyTracker.Domain.Interfaces;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class TransactionServiceTests
    {
        private readonly Mock<ITransactionRepository> _txRepo = new();
        private readonly Mock<IAccountRepository> _accountRepo = new();
        private readonly Mock<IValidator<TransactionDto>> _validator = new();
        private readonly Mock<IValidator<CreateTransferDto>> _transferValidator = new();
        private readonly Mock<ILogger<TransactionService>> _logger = new();
        private readonly Mock<ITimeZoneService> _tz = new();
        private readonly Mock<ITimeRangeService> _timeRange = new();
        private readonly Mock<ICategoryRepository> _categoryRepo = new();
        private readonly Mock<ICategoryService> _categoryService = new();
        private readonly Mock<ISystemCategoryResolver> _systemCategoryResolver = new();
        private readonly Mock<ITransactionRuleService> _ruleService = new();
        private readonly Mock<ILoanRepository> _loanRepo = new();

        private TransactionService CreateService()
            => new(
                _txRepo.Object,
                _accountRepo.Object,
                _validator.Object,
                _transferValidator.Object,
                _logger.Object,
                _tz.Object,
                _timeRange.Object,
                _categoryRepo.Object,
                _categoryService.Object,
                _systemCategoryResolver.Object,
                _ruleService.Object,
                _loanRepo.Object);

        [Fact]
        public async Task CreateAsync_WhenValidationFails_ReturnsValidationMessage()
        {
            _validator.Setup(x => x.ValidateAsync(It.IsAny<TransactionDto>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(new ValidationResult(new[] { new ValidationFailure("Amount", "Amount is required") }));
            var svc = CreateService();

            var result = await svc.CreateAsync(new TransactionDto());

            result.Success.Should().BeFalse();
            result.Message.Should().Be("Amount is required");
            _txRepo.Verify(x => x.AddAsync(It.IsAny<Transaction>()), Times.Never);
        }

        [Fact]
        public async Task CreateAsync_WhenValid_AddsTransactionAndUpdatesAccountBalance()
        {
            // For expense categories, mapper converts amount to a negative delta on account balance.
            _validator.Setup(x => x.ValidateAsync(It.IsAny<TransactionDto>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(new ValidationResult());
            _tz.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _tz.Setup(x => x.GetNowInUtc()).Returns(new DateTime(2026, 3, 5, 18, 0, 0, DateTimeKind.Utc));

            _categoryService.Setup(x => x.GetByIdAsync(2))
                .ReturnsAsync(OperationResult<CategoryDto?>.Ok(new CategoryDto { Id = 2, Type = CategoryTypeEnum.Expense }));

            var account = new Account { Id = 10, Name = "Cash", Balance = 100m, Icon = "Wallet", Type = AccountType.Cash };
            _accountRepo.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(account);
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            _txRepo.Setup(x => x.AddAsync(It.IsAny<Transaction>())).Returns(Task.CompletedTask);
            _txRepo.Setup(x => x.GetAccountBalanceAsync(10)).ReturnsAsync(-20m);

            var svc = CreateService();
            var dto = new TransactionDto
            {
                Name = "Lunch",
                AccountId = 10,
                CategoryId = 2,
                Amount = 20m,
                Date = new DateTime(2026, 3, 5),
                CreatedAt = new DateTime(2026, 3, 5),
                UpdatedAt = new DateTime(2026, 3, 5),
                Category = new CategoryDto { Id = 2, Type = CategoryTypeEnum.Expense }
            };

            var result = await svc.CreateAsync(dto);

            result.Success.Should().BeTrue();
            result.Message.Should().Be(OperationMessages.Created);
            _txRepo.Verify(x => x.AddAsync(It.Is<Transaction>(t => t.AccountId == 10 && t.Amount == -20m)), Times.Once);
            _accountRepo.Verify(x => x.UpdateAsync(It.Is<Account>(a => a.Id == 10 && a.Balance == -20m)), Times.Once);
        }

        [Fact]
        public async Task FindTransferMatchAsync_WhenPairedTransactionWithSameAmountExists_ReturnsIt()
        {
            _tz.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _txRepo.Setup(x => x.GetFilteredAsync(It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(new List<Transaction>
                {
                    new() { Id = 1, AccountId = 10, Name = "Expense", Amount = -283m, Date = new DateTime(2026, 9, 30) },
                    new() { Id = 2, AccountId = 10, Name = "Transfer from Cusca", Amount = 283m, TransferPairId = 3, Date = new DateTime(2026, 9, 30) }
                });
            var svc = CreateService();

            var result = await svc.FindTransferMatchAsync(10, 283m, new DateTime(2026, 9, 30, 21, 40, 0));

            result.Success.Should().BeTrue();
            result.Data.Should().NotBeNull();
            result.Data!.Id.Should().Be(2);
        }

        [Fact]
        public async Task FindTransferMatchAsync_WhenNoPairedTransactionMatches_ReturnsNullData()
        {
            _tz.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _txRepo.Setup(x => x.GetFilteredAsync(It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(new List<Transaction>
                {
                    new() { Id = 1, AccountId = 10, Amount = -283m, Date = new DateTime(2026, 9, 30) },
                    new() { Id = 2, AccountId = 10, Amount = 50m, TransferPairId = 3, Date = new DateTime(2026, 9, 30) }
                });
            var svc = CreateService();

            var result = await svc.FindTransferMatchAsync(10, 283m, new DateTime(2026, 9, 30));

            result.Success.Should().BeTrue();
            result.Data.Should().BeNull();
        }

        [Fact]
        public async Task FindTransferMatchAsync_WhenRepositoryThrows_ReturnsFail()
        {
            _tz.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _txRepo.Setup(x => x.GetFilteredAsync(It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ThrowsAsync(new Exception("boom"));
            var svc = CreateService();

            var result = await svc.FindTransferMatchAsync(10, 283m, new DateTime(2026, 9, 30));

            result.Success.Should().BeFalse();
        }

        [Fact]
        public async Task CreateAsync_WhenValid_SetsDtoIdFromCreatedTransaction()
        {
            _validator.Setup(x => x.ValidateAsync(It.IsAny<TransactionDto>(), It.IsAny<CancellationToken>()))
                .ReturnsAsync(new ValidationResult());
            _tz.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _tz.Setup(x => x.GetNowInUtc()).Returns(new DateTime(2026, 3, 5, 18, 0, 0, DateTimeKind.Utc));
            _categoryService.Setup(x => x.GetByIdAsync(1))
                .ReturnsAsync(OperationResult<CategoryDto?>.Ok(new CategoryDto { Id = 1, Type = CategoryTypeEnum.Income }));

            var account = new Account { Id = 10, Name = "Cash", Balance = 0m, Icon = "Wallet", Type = AccountType.Cash };
            _accountRepo.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(account);
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            _txRepo.Setup(x => x.AddAsync(It.IsAny<Transaction>()))
                .Callback<Transaction>(t => t.Id = 77)
                .Returns(Task.CompletedTask);
            _txRepo.Setup(x => x.GetAccountBalanceAsync(10)).ReturnsAsync(50m);

            var dto = new TransactionDto
            {
                Name = "Payback",
                AccountId = 10,
                CategoryId = 1,
                Amount = 50m,
                Date = new DateTime(2026, 3, 5),
                Category = new CategoryDto { Id = 1, Type = CategoryTypeEnum.Income }
            };

            var result = await CreateService().CreateAsync(dto);

            result.Success.Should().BeTrue();
            dto.Id.Should().Be(77);
        }

        [Fact]
        public async Task DeleteAsync_WhenNotFound_ReturnsFailResult()
        {
            _txRepo.Setup(x => x.GetByIdAsync(99)).ReturnsAsync((Transaction?)null);
            var svc = CreateService();

            var result = await svc.DeleteAsync(99);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.NotFound);
            _loanRepo.Verify(x => x.DeletePaymentsByTransactionIdAsync(It.IsAny<int>()), Times.Never);
        }

        [Fact]
        public async Task DeleteAsync_WhenFound_DeletesLinkedLoanPaymentsAndTransaction()
        {
            _txRepo.Setup(x => x.GetByIdAsync(5))
                .ReturnsAsync(new Transaction { Id = 5, AccountId = 10, Amount = 50m });
            _txRepo.Setup(x => x.DeleteAsync(5)).Returns(Task.CompletedTask);
            _txRepo.Setup(x => x.GetAccountBalanceAsync(10)).ReturnsAsync(0m);
            _loanRepo.Setup(x => x.DeletePaymentsByTransactionIdAsync(5)).Returns(Task.CompletedTask);
            var account = new Account { Id = 10, Name = "Cash", Balance = 50m, Icon = "Wallet", Type = AccountType.Cash };
            _accountRepo.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(account);
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);

            var result = await CreateService().DeleteAsync(5);

            result.Success.Should().BeTrue();
            _loanRepo.Verify(x => x.DeletePaymentsByTransactionIdAsync(5), Times.Once);
            _txRepo.Verify(x => x.DeleteAsync(5), Times.Once);
        }

        [Fact]
        public async Task RestoreAsync_WhenNothingDeleted_ReturnsNotFound()
        {
            _txRepo.Setup(x => x.RestoreAsync(99)).ReturnsAsync(new List<Transaction>());

            var result = await CreateService().RestoreAsync(99);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.NotFound);
            _accountRepo.Verify(x => x.UpdateAsync(It.IsAny<Account>()), Times.Never);
            _loanRepo.Verify(x => x.RestorePaymentsByTransactionIdAsync(It.IsAny<int>()), Times.Never);
        }

        [Fact]
        public async Task RestoreAsync_WhenTransferPairRestored_ReappliesBothAmountsToBalances()
        {
            _txRepo.Setup(x => x.RestoreAsync(5)).ReturnsAsync(new List<Transaction>
            {
                new() { Id = 5, AccountId = 10, Amount = -50m, TransferPairId = 6 },
                new() { Id = 6, AccountId = 11, Amount = 50m, TransferPairId = 5 },
            });
            // Balances are recalculated from the repository, so they reflect the rows that just came back.
            _txRepo.Setup(x => x.GetAccountBalanceAsync(10)).ReturnsAsync(50m);
            _txRepo.Setup(x => x.GetAccountBalanceAsync(11)).ReturnsAsync(50m);
            var from = new Account { Id = 10, Name = "Cash", Balance = 100m, Icon = "Wallet", Type = AccountType.Cash };
            var to = new Account { Id = 11, Name = "Bank", Balance = 0m, Icon = "AccountBalance", Type = AccountType.Bank };
            _accountRepo.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(from);
            _accountRepo.Setup(x => x.GetByIdAsync(11)).ReturnsAsync(to);
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);

            var result = await CreateService().RestoreAsync(5);

            result.Success.Should().BeTrue();
            from.Balance.Should().Be(50m);
            to.Balance.Should().Be(50m);
            _loanRepo.Verify(x => x.RestorePaymentsByTransactionIdAsync(5), Times.Once);
        }

        [Fact]
        public async Task DuplicateTransactionAsync_WhenCreditRelatedCategory_ReturnsFailResult()
        {
            // Business rule: credit-related transfer/payment categories cannot be duplicated.
            _txRepo.Setup(x => x.GetByIdAsync(4))
                .ReturnsAsync(new Transaction
                {
                    Id = 4,
                    CategoryId = 10,
                    Category = new Category
                    {
                        Id = 10,
                        Name = SystemCategoryNames.CREDIT_PAYMENT_NAME,
                        Type = CategoryTypeEnum.Transfer,
                        SystemCategoryCode = SystemCategoryCodes.CreditPayment,
                        Icon = "CreditCard"
                    }
                });
            var svc = CreateService();

            var result = await svc.DuplicateTransactionAsync(4);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.CreditPaymentCannotDuplicate);
        }

        [Fact]
        public async Task DuplicateTransactionAsync_WhenRegularTransaction_UpdatesAccountBalance()
        {
            _tz.Setup(x => x.GetNowInUtc()).Returns(new DateTime(2026, 3, 11, 12, 0, 0, DateTimeKind.Utc));

            _txRepo.Setup(x => x.GetByIdAsync(5))
                .ReturnsAsync(new Transaction
                {
                    Id = 5,
                    Name = "Lunch",
                    AccountId = 10,
                    Amount = -20m,
                    CategoryId = 2,
                    Date = new DateTime(2026, 3, 10, 12, 0, 0, DateTimeKind.Utc),
                    CreatedAt = new DateTime(2026, 3, 10, 12, 0, 0, DateTimeKind.Utc),
                    Category = new Category
                    {
                        Id = 2,
                        Name = "Food",
                        Type = CategoryTypeEnum.Expense,
                        Icon = "Restaurant"
                    }
                });

            _txRepo.Setup(x => x.AddAndReturnIdAsync(It.IsAny<Transaction>())).ReturnsAsync(77);

            var account = new Account { Id = 10, Name = "Cash", Balance = 100m, Icon = "Wallet", Type = AccountType.Cash };
            _accountRepo.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(account);
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            _txRepo.Setup(x => x.GetAccountBalanceAsync(10)).ReturnsAsync(-40m);

            var svc = CreateService();

            var result = await svc.DuplicateTransactionAsync(5);

            result.Success.Should().BeTrue();
            result.Data.Should().Be(77);
            _accountRepo.Verify(x => x.UpdateAsync(It.Is<Account>(a => a.Id == 10 && a.Balance == -40m)), Times.Once);
        }

        [Fact]
        public async Task DuplicateTransactionAsync_WhenBalanceUpdateFails_DeletesDuplicatedTransactionAndReturnsFail()
        {
            _tz.Setup(x => x.GetNowInUtc()).Returns(new DateTime(2026, 3, 11, 12, 0, 0, DateTimeKind.Utc));

            _txRepo.Setup(x => x.GetByIdAsync(6))
                .ReturnsAsync(new Transaction
                {
                    Id = 6,
                    Name = "Salary",
                    AccountId = 11,
                    Amount = 1000m,
                    CategoryId = 1,
                    Date = new DateTime(2026, 3, 10, 12, 0, 0, DateTimeKind.Utc),
                    CreatedAt = new DateTime(2026, 3, 10, 12, 0, 0, DateTimeKind.Utc),
                    Category = new Category
                    {
                        Id = 1,
                        Name = "Income",
                        Type = CategoryTypeEnum.Income,
                        Icon = "AttachMoney"
                    }
                });

            _txRepo.Setup(x => x.AddAndReturnIdAsync(It.IsAny<Transaction>())).ReturnsAsync(88);
            _txRepo.Setup(x => x.DeleteAsync(88)).Returns(Task.CompletedTask);

            var account = new Account { Id = 11, Name = "Bank", Balance = 500m, Icon = "AccountBalance", Type = AccountType.Bank };
            _accountRepo.Setup(x => x.GetByIdAsync(11)).ReturnsAsync(account);
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(false);

            var svc = CreateService();

            var result = await svc.DuplicateTransactionAsync(6);

            result.Success.Should().BeFalse();
            result.Message.Should().Be("Error updating account balance");
            _txRepo.Verify(x => x.DeleteAsync(88), Times.Once);
        }

        [Fact]
        public async Task GetFilteredAsync_AppliesSearchAndCategoryFilters()
        {
            // Repository returns a superset; service must apply app-layer text/category/type filters.
            _timeRange.Setup(x => x.GetDateRangeUtc(TimePeriodFilter.ThisMonth, null, null)).Returns((null, null));
            _tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _txRepo.Setup(x => x.GetFilteredAsync(null, null, It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(new List<Transaction>
                {
                    new()
                    {
                        Id = 1,
                        Name = "Market",
                        Description = "Groceries",
                        Amount = -50m,
                        CategoryId = 2,
                        Date = new DateTime(2026, 3, 2),
                        CreatedAt = new DateTime(2026, 3, 2),
                        Category = new Category { Id = 2, Name = "Food", Type = CategoryTypeEnum.Expense, Icon = "Restaurant" }
                    },
                    new()
                    {
                        Id = 2,
                        Name = "Salary",
                        Description = "Company",
                        Amount = 1000m,
                        CategoryId = 1,
                        Date = new DateTime(2026, 3, 1),
                        CreatedAt = new DateTime(2026, 3, 1),
                        Category = new Category { Id = 1, Name = "Income", Type = CategoryTypeEnum.Income, Icon = "AttachMoney" }
                    }
                });

            var svc = CreateService();
            var filter = new TransactionFilterDto
            {
                TimePeriod = TimePeriodFilter.ThisMonth,
                SearchText = "mark",
                CategoryIds = new List<int> { 2 },
                Types = new List<CategoryTypeEnum> { CategoryTypeEnum.Expense }
            };

            var result = await svc.GetFilteredAsync(filter);

            result.Success.Should().BeTrue();
            result.Data!.TotalCount.Should().Be(1);
            result.Data.Transactions[0].Name.Should().Be("Market");
        }

        [Fact]
        public async Task GetFilteredAsync_SortsByLocalDayThenByRegistrationNotByTimeOfDay()
        {
            _timeRange.Setup(x => x.GetDateRangeUtc(TimePeriodFilter.ThisMonth, null, null)).Returns((null, null));
            _tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            var expense = new Category { Id = 2, Name = "Food", Type = CategoryTypeEnum.Expense, Icon = "Restaurant" };
            _txRepo.Setup(x => x.GetFilteredAsync(null, null, It.IsAny<List<int>>(), It.IsAny<List<int>>(), It.IsAny<bool>()))
                .ReturnsAsync(new List<Transaction>
                {
                    // Imported: real time of day, registered first.
                    new() { Id = 1, Name = "Imported", Amount = -5m, CategoryId = 2, Category = expense, Date = new DateTime(2026, 3, 2, 16, 38, 45), CreatedAt = new DateTime(2026, 3, 2, 16, 40, 0) },
                    // Manual: local midnight, registered later the same day.
                    new() { Id = 2, Name = "Manual", Amount = -7m, CategoryId = 2, Category = expense, Date = new DateTime(2026, 3, 2), CreatedAt = new DateTime(2026, 3, 2, 17, 0, 0) },
                    new() { Id = 3, Name = "Yesterday", Amount = -9m, CategoryId = 2, Category = expense, Date = new DateTime(2026, 3, 1, 23, 0, 0), CreatedAt = new DateTime(2026, 3, 1, 23, 5, 0) }
                });

            var result = await CreateService().GetFilteredAsync(new TransactionFilterDto { TimePeriod = TimePeriodFilter.ThisMonth });

            result.Success.Should().BeTrue();
            result.Data!.Transactions.Select(t => t.Name).Should().Equal("Manual", "Imported", "Yesterday");
        }

        [Fact]
        public async Task GetAccountBalanceAsync_WhenRepositoryThrows_ReturnsUnexpectedError()
        {
            _txRepo.Setup(x => x.GetAccountBalanceAsync(3)).ThrowsAsync(new Exception("db down"));
            var svc = CreateService();

            var result = await svc.GetAccountBalanceAsync(3);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.UnexpectedError);
        }

        [Fact]
        public async Task GetCategoryStatsAsync_UsesLocalMonthFromTimeZoneService()
        {
            _tz.Setup(x => x.GetLocalTimeInConfiguredTimeZone())
                .Returns(new DateTime(2026, 3, 1, 10, 0, 0));
            _tz.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>()))
                .Returns((DateTime d) => d.AddHours(-6));

            _txRepo.Setup(x => x.GetAllAsync())
                .ReturnsAsync(new List<Transaction>
                {
                    new()
                    {
                        Id = 1,
                        CategoryId = 7,
                        Amount = 120m,
                        Date = new DateTime(2026, 3, 1, 2, 0, 0, DateTimeKind.Utc)
                    },
                    new()
                    {
                        Id = 2,
                        CategoryId = 7,
                        Amount = 80m,
                        Date = new DateTime(2026, 3, 1, 15, 0, 0, DateTimeKind.Utc)
                    }
                });

            var svc = CreateService();
            var result = await svc.GetCategoryStatsAsync(7);

            result.Success.Should().BeTrue();
            result.Data.Should().NotBeNull();
            result.Data!.TotalCount.Should().Be(2);
            result.Data.ThisMonthAmount.Should().Be(80m);
        }

        [Fact]
        public async Task GetByCategoryForMonthAsync_WithHalfMonth_UsesQuincenaRange()
        {
            _tz.Setup(z => z.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);

            DateTime? capturedFrom = null;
            DateTime? capturedTo = null;
            _txRepo.Setup(t => t.GetByCategoryTreeAsync(7, It.IsAny<DateTime>(), It.IsAny<DateTime>()))
                .Callback<int, DateTime, DateTime>((_, from, to) =>
                {
                    capturedFrom = from;
                    capturedTo = to;
                })
                .ReturnsAsync(new List<Transaction>());

            var svc = CreateService();

            var result = await svc.GetByCategoryForMonthAsync(7, 2026, 3, halfMonth: 2);

            result.Success.Should().BeTrue();
            capturedFrom.Should().Be(new DateTime(2026, 3, 16, 0, 0, 0));
            capturedTo.Should().Be(new DateTime(2026, 3, 31, 23, 59, 59));
        }

        [Fact]
        public async Task GetByCategoryForMonthAsync_WhenRepositoryThrows_ReturnsUnexpectedError()
        {
            _tz.Setup(z => z.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _txRepo.Setup(t => t.GetByCategoryTreeAsync(It.IsAny<int>(), It.IsAny<DateTime>(), It.IsAny<DateTime>()))
                .ThrowsAsync(new Exception("db down"));

            var svc = CreateService();

            var result = await svc.GetByCategoryForMonthAsync(7, 2026, 3);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.UnexpectedError);
        }
    }
}
