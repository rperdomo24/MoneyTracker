using FluentAssertions;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Account;
using MoneyTracker.Domain.Interfaces;
using Moq;

namespace MoneyTracker.Tests.Services
{
    public class AccountServiceTests
    {
        private readonly Mock<IAccountRepository> _accountRepo = new();
        private readonly Mock<ITransactionRepository> _transactionRepo = new();
        private readonly Mock<ITransactionService> _transactionService = new();
        private readonly Mock<ITimeZoneService> _timeZoneService = new();
        private readonly Mock<ISystemCategoryResolver> _systemCategoryResolver = new();

        private AccountService CreateService()
            => new AccountService(
                _accountRepo.Object,
                _transactionRepo.Object,
                _transactionService.Object,
                _timeZoneService.Object,
                _systemCategoryResolver.Object);

        [Fact]
        public async Task GetHistoryAsync_WalksTheBalanceBackFromToday()
        {
            var today = new DateTime(2026, 12, 23);
            _timeZoneService.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(today.AddHours(10));
            _timeZoneService.Setup(x => x.ConvertToUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _timeZoneService.Setup(x => x.ConvertFromUtc(It.IsAny<DateTime>())).Returns((DateTime d) => d);
            _accountRepo.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Account { Id = 1, Balance = 130m });
            Transaction Move(int days, decimal amount, string? code = null) => new() { Date = today.AddDays(days), Amount = amount, Category = new Category { SystemCategoryCode = code } };
            _transactionRepo.Setup(x => x.GetFilteredAsync(today.AddDays(-2), null, It.IsAny<List<int>>(), It.IsAny<List<int>>(), true))
                .ReturnsAsync([Move(0, -20m), Move(-1, 50m, SystemCategoryCodes.TransferIn), Move(-1, 10m, SystemCategoryCodes.BalanceAdjustmentIncome), Move(5, -10m)]);

            var result = await CreateService().GetHistoryAsync(1, 3);

            // The movement dated next week is already in the stored balance, not in today's.
            result.Data!.Points.Select(p => p.Balance).Should().Equal(100m, 160m, 140m);
            result.Data.In.Should().Be(50m);
            result.Data.Out.Should().Be(20m);
            result.Data.Count.Should().Be(2);
        }

        [Fact]
        public async Task GetHistoryAsync_OfAnUnknownAccount_Fails()
        {
            var result = await CreateService().GetHistoryAsync(99);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.NotFound);
        }

        [Fact]
        public async Task GetUsageAsync_AsksTheRepositoryForTheLastNinetyDaysAndReturnsTheCounts()
        {
            var now = new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc);
            _timeZoneService.Setup(x => x.GetNowInUtc()).Returns(now);
            _accountRepo.Setup(x => x.GetUsageCountsAsync(now.AddDays(-90))).ReturnsAsync(new Dictionary<int, int> { [4] = 7 });

            var result = await CreateService().GetUsageAsync();

            result.Success.Should().BeTrue();
            result.Data.Should().BeEquivalentTo(new Dictionary<int, int> { [4] = 7 });
        }

        [Theory]
        [InlineData(0, 1)]
        [InlineData(-5, 1)]
        [InlineData(9999, 365)]
        public async Task GetUsageAsync_ClampsTheWindowBetweenOneDayAndOneYear(int asked, int used)
        {
            var now = new DateTime(2026, 12, 21, 12, 0, 0, DateTimeKind.Utc);
            _timeZoneService.Setup(x => x.GetNowInUtc()).Returns(now);
            _accountRepo.Setup(x => x.GetUsageCountsAsync(now.AddDays(-used))).ReturnsAsync(new Dictionary<int, int>());

            var result = await CreateService().GetUsageAsync(asked);

            result.Success.Should().BeTrue();
            _accountRepo.Verify(x => x.GetUsageCountsAsync(now.AddDays(-used)), Times.Once);
        }

        [Fact]
        public async Task GetAllAsync_ReturnsAccountsOrderedByType()
        {
            _accountRepo.Setup(x => x.GetAllAsync())
                .ReturnsAsync(new List<Account>
                {
                    new() { Id = 2, Name = "Credit", Type = AccountType.Credit, Icon = "CreditCard" },
                    new() { Id = 1, Name = "Cash", Type = AccountType.Cash, Icon = "Wallet" }
                });

            var service = CreateService();

            var result = await service.GetAllAsync();

            result.Success.Should().BeTrue();
            result.Message.Should().Be(OperationMessages.DataRetrieved);
            result.Data.Should().NotBeNull();
            result.Data!.Select(x => x.Type).Should().ContainInOrder(AccountType.Cash, AccountType.Credit);
        }

        [Fact]
        public async Task GetByIdAsync_WhenNotFound_ReturnsFailResult()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(It.IsAny<int>())).ReturnsAsync((Account?)null);
            var service = CreateService();

            var result = await service.GetByIdAsync(999);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.NotFound);
        }

        [Fact]
        public async Task UpdateAsync_WhenNotFound_ReturnsFailResult()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(It.IsAny<int>())).ReturnsAsync((Account?)null);
            var service = CreateService();

            var result = await service.UpdateAsync(new AccountDto { Id = 1, Name = "Main", Icon = AccountIcon.Wallet });

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.NotFound);
        }

        [Fact]
        public async Task UpdateAsync_PersistsIsHiddenFlag()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(1))
                .ReturnsAsync(new Account { Id = 1, Name = "Old", Icon = "Wallet", Type = AccountType.Cash, IsHidden = false });
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            var service = CreateService();

            var result = await service.UpdateAsync(new AccountDto
            {
                Id = 1,
                Name = "Old",
                Icon = AccountIcon.Wallet,
                Type = AccountType.Cash,
                IsHidden = true
            });

            result.Success.Should().BeTrue();
            _accountRepo.Verify(x => x.UpdateAsync(It.Is<Account>(a => a.Id == 1 && a.IsHidden)), Times.Once);
        }

        [Fact]
        public async Task GetAllAsync_MapsIsHiddenToDto()
        {
            _accountRepo.Setup(x => x.GetAllAsync())
                .ReturnsAsync(new List<Account>
                {
                    new() { Id = 1, Name = "Cash", Type = AccountType.Cash, Icon = "Wallet", IsHidden = true }
                });
            var service = CreateService();

            var result = await service.GetAllAsync();

            result.Success.Should().BeTrue();
            result.Data!.Single().IsHidden.Should().BeTrue();
        }

        [Fact]
        public async Task UpdateAsync_WhenRepositoryUpdateFails_ReturnsFailResult()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(1))
                .ReturnsAsync(new Account { Id = 1, Name = "Old", Icon = "Wallet", Type = AccountType.Cash });
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(false);
            var service = CreateService();

            var result = await service.UpdateAsync(new AccountDto
            {
                Id = 1,
                Name = "Updated",
                Icon = AccountIcon.Payments,
                Type = AccountType.Bank
            });

            result.Success.Should().BeFalse();
            result.Message.Should().Be("Error updating account");
        }

        [Fact]
        public async Task DeleteAsync_WhenSuccess_ReturnsDeletedMessage()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(1))
                .ReturnsAsync(new Account { Id = 1, Name = "Main", Icon = "Wallet", Type = AccountType.Cash });
            _transactionRepo.Setup(x => x.SoftDeleteByAccountAsync(1, It.IsAny<CancellationToken>()))
                .ReturnsAsync(new List<int>());
            _accountRepo.Setup(x => x.DeleteAsync(1)).ReturnsAsync(true);
            var service = CreateService();

            var result = await service.DeleteAsync(1);

            result.Success.Should().BeTrue();
            result.Message.Should().Be(OperationMessages.Deleted);
            _transactionRepo.Verify(x => x.SoftDeleteByAccountAsync(1, It.IsAny<CancellationToken>()), Times.Once);
        }

        [Fact]
        public async Task DeleteAsync_WhenRelatedAccountNeedsSync_UpdatesBalanceBeforeDeleting()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(1))
                .ReturnsAsync(new Account { Id = 1, Name = "Main", Icon = "Wallet", Type = AccountType.Cash });
            _transactionRepo.Setup(x => x.SoftDeleteByAccountAsync(1, It.IsAny<CancellationToken>()))
                .ReturnsAsync(new List<int> { 1, 2 });

            var related = new Account { Id = 2, Name = "Savings", Icon = "Savings", Type = AccountType.Savings, Balance = 999m };
            _accountRepo.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(related);
            _transactionService.Setup(x => x.GetAccountBalanceAsync(2))
                .ReturnsAsync(OperationResult<decimal>.Ok(120m));
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            _accountRepo.Setup(x => x.DeleteAsync(1)).ReturnsAsync(true);

            var service = CreateService();

            var result = await service.DeleteAsync(1);

            result.Success.Should().BeTrue();
            related.Balance.Should().Be(120m);
            _accountRepo.Verify(x => x.UpdateAsync(It.Is<Account>(a => a.Id == 2 && a.Balance == 120m)), Times.Once);
            _accountRepo.Verify(x => x.DeleteAsync(1), Times.Once);
        }

        [Fact]
        public async Task CreateWithInitialBalanceAsync_WhenDuplicateName_ReturnsFailResult()
        {
            _accountRepo.Setup(x => x.GetAllAsync())
                .ReturnsAsync(new List<Account> { new() { Name = "Main", Icon = "Wallet", Type = AccountType.Cash } });
            var service = CreateService();

            var result = await service.CreateWithInitialBalanceAsync(
                new AccountDto { Name = "Main", Icon = AccountIcon.Wallet, Type = AccountType.Cash }, 100m);

            result.Success.Should().BeFalse();
            result.Message.Should().Be(OperationMessages.DuplicateName);
            _accountRepo.Verify(x => x.AddAsync(It.IsAny<Account>()), Times.Never);
        }

        [Fact]
        public async Task CreateWithInitialBalanceAsync_WithInitialBalance_CreatesInitialTransaction()
        {
            // Fix local time to keep transaction timestamps deterministic.
            var now = new DateTime(2026, 3, 5, 10, 0, 0);
            _timeZoneService.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(now);
            _accountRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<Account>());
            _accountRepo.Setup(x => x.AddAsync(It.IsAny<Account>()))
                .ReturnsAsync(true)
                .Callback<Account>(a => a.Id = 77);
            _systemCategoryResolver.Setup(x => x.GetInitialBalanceCategoryIdAsync(true, It.IsAny<CancellationToken>()))
                .ReturnsAsync(1001);
            _transactionService.Setup(x => x.CreateAsync(It.IsAny<TransactionDto>()))
                .ReturnsAsync(OperationResult<bool>.Ok(true));

            var service = CreateService();
            var dto = new AccountDto { Name = "Wallet", Icon = AccountIcon.Wallet, Type = AccountType.Cash };

            var result = await service.CreateWithInitialBalanceAsync(dto, 250m);

            result.Success.Should().BeTrue();
            result.Message.Should().Be(OperationMessages.Created);
            // Verify that an initial-balance system transaction is generated with the new account Id.
            _transactionService.Verify(x => x.CreateAsync(It.Is<TransactionDto>(t =>
                t.AccountId == 77 &&
                t.CategoryId == 1001 &&
                t.Amount == 250m &&
                t.Date == now &&
                t.Description == $"{SystemCategoryNames.INITIAL_BALANCE_NAME} - {dto.Name}")), Times.Once);
        }

        [Fact]
        public async Task AdjustBalanceAsync_WhenNoChange_ReturnsNoChangesMessage()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(3))
                .ReturnsAsync(new Account { Id = 3, Name = "Bank", Balance = 300m, Icon = "Wallet", Type = AccountType.Bank });
            var service = CreateService();

            var result = await service.AdjustBalanceAsync(3, 300m);

            result.Success.Should().BeTrue();
            result.Message.Should().Be("No changes in balance");
            _transactionService.Verify(x => x.CreateAsync(It.IsAny<TransactionDto>()), Times.Never);
        }

        [Fact]
        public async Task AdjustBalanceAsync_WhenPositiveAdjustment_CreatesAdjustmentTransaction()
        {
            // Account goes from 100 to 250, so adjustment must be +150.
            var now = new DateTime(2026, 3, 5, 11, 0, 0);
            _timeZoneService.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(now);
            _accountRepo.Setup(x => x.GetByIdAsync(4))
                .ReturnsAsync(new Account { Id = 4, Name = "Bank", Balance = 100m, Icon = "Wallet", Type = AccountType.Bank });
            _systemCategoryResolver.Setup(x => x.GetBalanceAdjustmentCategoryIdAsync(true, It.IsAny<CancellationToken>()))
                .ReturnsAsync(2001);
            _transactionService.Setup(x => x.CreateAsync(It.IsAny<TransactionDto>()))
                .ReturnsAsync(OperationResult<bool>.Ok(true));
            var service = CreateService();

            var result = await service.AdjustBalanceAsync(4, 250m, "manual fix");

            result.Success.Should().BeTrue();
            result.Message.Should().StartWith("Balance adjusted by +");
            _transactionService.Verify(x => x.CreateAsync(It.Is<TransactionDto>(t =>
                t.AccountId == 4 &&
                t.CategoryId == 2001 &&
                t.Amount == 150m &&
                t.Date == now &&
                t.Description == $"{SystemCategoryNames.BALANCE_ADJUSTMENT_NAME} - Bank")), Times.Once);
        }

        [Fact]
        public async Task AdjustBalanceAsync_WhenNegativeAdjustment_CreatesAdjustmentTransactionWithPositiveAmount()
        {
            // Account goes from 612.08 to 0, so adjustment is -612.08, but Amount must stay a positive magnitude
            // (sign is derived from the category, same convention as CreateInitialBalanceTransactionAsync).
            var now = new DateTime(2026, 3, 5, 11, 0, 0);
            _timeZoneService.Setup(x => x.GetLocalTimeInConfiguredTimeZone()).Returns(now);
            _accountRepo.Setup(x => x.GetByIdAsync(5))
                .ReturnsAsync(new Account { Id = 5, Name = "Bank", Balance = 612.08m, Icon = "Wallet", Type = AccountType.Bank });
            _systemCategoryResolver.Setup(x => x.GetBalanceAdjustmentCategoryIdAsync(false, It.IsAny<CancellationToken>()))
                .ReturnsAsync(2002);
            _transactionService.Setup(x => x.CreateAsync(It.IsAny<TransactionDto>()))
                .ReturnsAsync(OperationResult<bool>.Ok(true));
            var service = CreateService();

            var result = await service.AdjustBalanceAsync(5, 0m);

            result.Success.Should().BeTrue();
            result.Message.Should().StartWith("Balance adjusted by ");
            _transactionService.Verify(x => x.CreateAsync(It.Is<TransactionDto>(t =>
                t.AccountId == 5 &&
                t.CategoryId == 2002 &&
                t.Amount == 612.08m)), Times.Once);
        }

        [Fact]
        public async Task AdjustBalanceAsync_WhenTransactionCreationFails_ReturnsFailResult()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(6))
                .ReturnsAsync(new Account { Id = 6, Name = "Bank", Balance = 612.08m, Icon = "Wallet", Type = AccountType.Bank });
            _systemCategoryResolver.Setup(x => x.GetBalanceAdjustmentCategoryIdAsync(false, It.IsAny<CancellationToken>()))
                .ReturnsAsync(2002);
            _transactionService.Setup(x => x.CreateAsync(It.IsAny<TransactionDto>()))
                .ReturnsAsync(OperationResult<bool>.Fail("The amount must be greater than zero."));
            var service = CreateService();

            var result = await service.AdjustBalanceAsync(6, 0m);

            result.Success.Should().BeFalse();
            result.Message.Should().Be("The amount must be greater than zero.");
        }

        [Fact]
        public async Task SyncBalanceAsync_WhenBalanceCalculationFails_ReturnsFailResult()
        {
            _accountRepo.Setup(x => x.GetByIdAsync(8))
                .ReturnsAsync(new Account { Id = 8, Name = "Savings", Icon = "Savings", Type = AccountType.Savings });
            _transactionService.Setup(x => x.GetAccountBalanceAsync(8))
                .ReturnsAsync(OperationResult<decimal>.Fail("calc failed"));
            var service = CreateService();

            var result = await service.SyncBalanceAsync(8);

            result.Success.Should().BeFalse();
            result.Message.Should().Be("calc failed");
            _accountRepo.Verify(x => x.UpdateAsync(It.IsAny<Account>()), Times.Never);
        }

        [Fact]
        public async Task SyncBalanceAsync_WhenSuccess_UpdatesAccountBalance()
        {
            // Sync should overwrite persisted balance with the calculated transaction balance.
            var account = new Account { Id = 8, Name = "Savings", Balance = 0m, Icon = "Savings", Type = AccountType.Savings };
            _accountRepo.Setup(x => x.GetByIdAsync(8)).ReturnsAsync(account);
            _transactionService.Setup(x => x.GetAccountBalanceAsync(8))
                .ReturnsAsync(OperationResult<decimal>.Ok(123.45m));
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            var service = CreateService();

            var result = await service.SyncBalanceAsync(8);

            result.Success.Should().BeTrue();
            result.Message.Should().Be("Account balance synced successfully");
            account.Balance.Should().Be(123.45m);
            _accountRepo.Verify(x => x.UpdateAsync(It.Is<Account>(a => a.Id == 8 && a.Balance == 123.45m)), Times.Once);
        }

        [Fact]
        public async Task HasAccountByType_WhenAccountsExist_ReturnsTrueAndFoundMessage()
        {
            _accountRepo.Setup(x => x.HasAccountsByTypeAsync(AccountType.Credit)).ReturnsAsync(true);
            var service = CreateService();

            var result = await service.HasAccountByType(AccountType.Credit);

            result.Success.Should().BeTrue();
            result.Data.Should().BeTrue();
            result.Message.Should().Be("Accounts found");
        }

        [Fact]
        public async Task SyncAllBalancesAsync_WhenAllSucceed_ReturnsSyncedCount()
        {
            var accounts = new List<Account>
            {
                new Account { Id = 1, Name = "Checking", TenantId = Guid.NewGuid() },
                new Account { Id = 2, Name = "Savings", TenantId = Guid.NewGuid() }
            };
            _accountRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(accounts);
            _transactionService.Setup(x => x.GetAccountBalanceAsync(It.IsAny<int>()))
                .ReturnsAsync(OperationResult<decimal>.Ok(100m));
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            var service = CreateService();

            var result = await service.SyncAllBalancesAsync();

            result.Success.Should().BeTrue();
            result.Data.Should().Be(2);
        }

        [Fact]
        public async Task SyncAllBalancesAsync_WhenOneBalanceCalculationFails_StillSyncsOthers()
        {
            var accounts = new List<Account>
            {
                new Account { Id = 1, Name = "Checking", TenantId = Guid.NewGuid() },
                new Account { Id = 2, Name = "Savings", TenantId = Guid.NewGuid() }
            };
            _accountRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(accounts);
            _transactionService.Setup(x => x.GetAccountBalanceAsync(1))
                .ReturnsAsync(OperationResult<decimal>.Fail("Error"));
            _transactionService.Setup(x => x.GetAccountBalanceAsync(2))
                .ReturnsAsync(OperationResult<decimal>.Ok(50m));
            _accountRepo.Setup(x => x.UpdateAsync(It.IsAny<Account>())).ReturnsAsync(true);
            var service = CreateService();

            var result = await service.SyncAllBalancesAsync();

            result.Success.Should().BeTrue();
            result.Data.Should().Be(1);
            result.Message.Should().Contain("Checking");
        }

        [Fact]
        public async Task SyncAllBalancesAsync_WhenNoAccounts_ReturnsZero()
        {
            _accountRepo.Setup(x => x.GetAllAsync()).ReturnsAsync(new List<Account>());
            var service = CreateService();

            var result = await service.SyncAllBalancesAsync();

            result.Success.Should().BeTrue();
            result.Data.Should().Be(0);
        }
    }
}
