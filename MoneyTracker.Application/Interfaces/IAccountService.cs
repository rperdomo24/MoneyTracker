using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Domain.Enums.Account;

namespace MoneyTracker.Application.Interfaces
{
    public interface IAccountService
    {
        Task<OperationResult<List<AccountDto>>> GetAllAsync();
        Task<OperationResult<AccountDto>> GetByIdAsync(int id);
        Task<OperationResult> UpdateAsync(AccountDto dto);
        Task<OperationResult> DeleteAsync(int id);
        Task<OperationResult> CreateAsync(AccountDto dto);
        Task<OperationResult> CreateWithInitialBalanceAsync(AccountDto dto, decimal initialBalance);
        Task<OperationResult> AdjustBalanceAsync(int accountId, decimal newBalance, string reason = "");
        Task<OperationResult<List<AccountDto>>> GetAccountsWithBalancesAsync();
        Task<OperationResult<bool>> HasAccountByType(AccountType accountType);
        Task<OperationResult> SyncBalanceAsync(int accountId);
        Task<OperationResult<int>> SyncAllBalancesAsync();
        Task<OperationResult<bool>> ToggleNetWorthAsync(int id);
        // Movements per account over the last `days` days (accountId -> count), for "most used" pickers.
        Task<OperationResult<Dictionary<int, int>>> GetUsageAsync(int days = 90);
        // Daily balance and money in/out of one account over the last `days` local days.
        Task<OperationResult<AccountHistoryDto>> GetHistoryAsync(int accountId, int days = 30);
    }
}
