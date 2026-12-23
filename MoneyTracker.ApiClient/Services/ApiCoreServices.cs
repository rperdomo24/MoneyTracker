using MoneyTracker.Application.Common;
using MoneyTracker.Domain.Enums.Account;
using static MoneyTracker.ApiClient.ApiHttpClient;

namespace MoneyTracker.ApiClient.Services;

public class ApiAccountService(ApiHttpClient api) : IAccountService
{
    public Task<OperationResult<List<AccountDto>>> GetAllAsync() => api.GetAsync<List<AccountDto>>("accounts/basic");
    public Task<OperationResult<AccountDto>> GetByIdAsync(int id) => api.GetAsync<AccountDto>($"accounts/{id}");
    public Task<OperationResult> UpdateAsync(AccountDto dto) => api.SendAsync(HttpMethod.Put, $"accounts/{dto.Id}", dto);
    public Task<OperationResult> DeleteAsync(int id) => api.SendAsync(HttpMethod.Delete, $"accounts/{id}");
    public Task<OperationResult> CreateAsync(AccountDto dto) => api.SendAsync(HttpMethod.Post, "accounts", dto);
    public Task<OperationResult> CreateWithInitialBalanceAsync(AccountDto dto, decimal initialBalance) =>
        api.SendAsync(HttpMethod.Post, "accounts/with-initial-balance", new { account = dto, initialBalance });
    public Task<OperationResult> AdjustBalanceAsync(int accountId, decimal newBalance, string reason = "") =>
        api.SendAsync(HttpMethod.Post, $"accounts/{accountId}/adjust-balance", new { newBalance, reason });
    public Task<OperationResult<List<AccountDto>>> GetAccountsWithBalancesAsync() => api.GetAsync<List<AccountDto>>("accounts");
    public Task<OperationResult<bool>> HasAccountByType(AccountType accountType) => api.GetAsync<bool>($"accounts/exists-by-type/{accountType}");
    public Task<OperationResult> SyncBalanceAsync(int accountId) => api.SendAsync(HttpMethod.Post, $"accounts/{accountId}/sync-balance");
    public Task<OperationResult<int>> SyncAllBalancesAsync() => api.SendAsync<int>(HttpMethod.Post, "accounts/sync-balances");
    public Task<OperationResult<bool>> ToggleNetWorthAsync(int id) => api.SendAsync<bool>(HttpMethod.Post, $"accounts/{id}/toggle-net-worth");
    public Task<OperationResult<Dictionary<int, int>>> GetUsageAsync(int days = 90) => api.GetAsync<Dictionary<int, int>>(Url("accounts/usage", ("days", days)));
    public Task<OperationResult<AccountHistoryDto>> GetHistoryAsync(int accountId, int days = 30) => api.GetAsync<AccountHistoryDto>(Url($"accounts/{accountId}/history", ("days", days)));
}

public class ApiCategoryService(ApiHttpClient api) : ICategoryService
{
    public Task<OperationResult<List<CategoryDto>>> GetAllAsync() => api.GetAsync<List<CategoryDto>>("categories/flat");
    public Task<OperationResult<CategoryDto?>> GetByIdAsync(int id) => api.GetAsync<CategoryDto?>($"categories/{id}");
    public Task<OperationResult<bool>> CreateAsync(CategoryDto dto) => api.SendAsync<bool>(HttpMethod.Post, "categories", dto);
    public Task<OperationResult<bool>> UpdateAsync(CategoryDto dto) => api.SendAsync<bool>(HttpMethod.Put, $"categories/{dto.Id}", dto);
    public Task<OperationResult<bool>> SetHiddenAsync(int id, bool isHidden) => api.SendAsync<bool>(HttpMethod.Put, $"categories/{id}/hidden", new { isHidden });
    public Task<OperationResult<bool>> DeleteAsync(int id) => api.SendAsync<bool>(HttpMethod.Delete, $"categories/{id}");
    public Task<OperationResult<List<CategoryDto>>> GetAllWithChildAsync(bool incluideSystem = true) =>
        api.GetAsync<List<CategoryDto>>(Url("categories", ("includeSystem", incluideSystem)));
    public Task<OperationResult<bool>> MergeAsync(int sourceId, int targetId, List<int> transactionIdsToMove, bool isFullMerge) =>
        api.SendAsync<bool>(HttpMethod.Post, $"categories/{sourceId}/merge", new { targetId, transactionIdsToMove, isFullMerge });
    public Task<OperationResult<CategoryMergePreviewDto>> GetMergePreviewAsync(int sourceId, int targetId) =>
        api.GetAsync<CategoryMergePreviewDto>(Url($"categories/{sourceId}/merge-preview", ("targetId", targetId)));
    public Task<OperationResult<Dictionary<int, int>>> GetUsageAsync(int days = 90) => api.GetAsync<Dictionary<int, int>>(Url("categories/usage", ("days", days)));
}

public class ApiMerchantService(ApiHttpClient api) : IMerchantService
{
    public Task<OperationResult<List<MerchantDto>>> GetAllAsync() => api.GetAsync<List<MerchantDto>>("merchants");
    public Task<OperationResult<MerchantDto>> GetByIdAsync(int id) => api.GetAsync<MerchantDto>($"merchants/{id}");
    public Task<OperationResult<bool>> CreateAsync(MerchantDto dto) => api.SendAsync<bool>(HttpMethod.Post, "merchants", dto);
    public Task<OperationResult<bool>> UpdateAsync(MerchantDto dto) => api.SendAsync<bool>(HttpMethod.Put, $"merchants/{dto.Id}", dto);
    public Task<OperationResult<bool>> SetHiddenAsync(int id, bool isHidden) => api.SendAsync<bool>(HttpMethod.Put, $"merchants/{id}/hidden", new { isHidden });
    public Task<OperationResult<bool>> DeleteAsync(int id) => api.SendAsync<bool>(HttpMethod.Delete, $"merchants/{id}");
}
