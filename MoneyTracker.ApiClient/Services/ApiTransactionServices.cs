using MoneyTracker.Application.Common;
using static MoneyTracker.ApiClient.ApiHttpClient;

namespace MoneyTracker.ApiClient.Services;

public class ApiTransactionService(ApiHttpClient api) : ITransactionService
{
    public Task<OperationResult<List<TransactionDto>>> GetAllAsync() => api.GetAsync<List<TransactionDto>>("transactions");
    public Task<OperationResult<TransactionDto>> GetByIdAsync(int id) => api.GetAsync<TransactionDto>($"transactions/{id}");
    public Task<OperationResult<bool>> CreateAsync(TransactionDto dto) => api.SendAsync<bool>(HttpMethod.Post, "transactions", dto);
    public Task<OperationResult<bool>> UpdateAsync(TransactionDto dto) => api.SendAsync<bool>(HttpMethod.Put, $"transactions/{dto.Id}", dto);
    public Task<OperationResult<bool>> DeleteAsync(int id) => api.SendAsync<bool>(HttpMethod.Delete, $"transactions/{id}");
    public Task<OperationResult<bool>> RestoreAsync(int id) => api.SendAsync<bool>(HttpMethod.Post, $"transactions/{id}/restore");
    public Task<OperationResult<CategoryStatsDto>> GetCategoryStatsAsync(int categoryId) => api.GetAsync<CategoryStatsDto>($"transactions/category-stats/{categoryId}");
    public Task<OperationResult<TransactionSummaryDto>> GetFilteredAsync(TransactionFilterDto filter) => api.SendAsync<TransactionSummaryDto>(HttpMethod.Post, "transactions/search", filter);
    public Task<OperationResult<bool>> CreateTransferAsync(CreateTransferDto dto) => api.SendAsync<bool>(HttpMethod.Post, "transactions/transfers", dto);
    public Task<OperationResult<TransactionDto?>> FindTransferMatchAsync(int accountId, decimal amount, DateTime dateLocal) =>
        api.GetAsync<TransactionDto?>(Url("transactions/transfers/match", ("accountId", accountId), ("amount", amount), ("dateLocal", dateLocal)));
    public Task<OperationResult<TransactionWithPairDto>> GetByIdWithPairAsync(int id) => api.GetAsync<TransactionWithPairDto>($"transactions/{id}/with-pair");
    public Task<OperationResult<bool>> UpdateTransferAsync(UpdateTransferDto dto) => api.SendAsync<bool>(HttpMethod.Put, "transactions/transfers", dto);
    public Task<OperationResult<bool>> DeleteTransferAsync(int transactionId) => api.SendAsync<bool>(HttpMethod.Delete, $"transactions/transfers/{transactionId}");
    public Task<OperationResult<int>> DuplicateTransactionAsync(int transactionId) => api.SendAsync<int>(HttpMethod.Post, $"transactions/{transactionId}/duplicate");
    public Task<OperationResult<List<TransactionDto>>> GetByCategoryForMonthAsync(int categoryId, int year, int month, int halfMonth = 0) =>
        api.GetAsync<List<TransactionDto>>(Url($"transactions/by-category/{categoryId}", ("year", year), ("month", month), ("halfMonth", halfMonth)));
    public Task<OperationResult<decimal>> GetAccountBalanceAsync(int accountId) => api.GetAsync<decimal>($"transactions/account-balance/{accountId}");
}

public class ApiTransactionAttachmentService(ApiHttpClient api) : ITransactionAttachmentService
{
    public Task<OperationResult<List<TransactionAttachmentDto>>> GetByTransactionIdAsync(int transactionId) =>
        api.GetAsync<List<TransactionAttachmentDto>>(Url($"transactions/{transactionId}/attachments", ("includeContent", true)));

    public async Task<OperationResult<TransactionAttachmentDto>> AddAsync(int transactionId, string fileName, string? contentType, byte[] content)
    {
        var r = await api.UploadAsync<TransactionAttachmentDto>($"transactions/{transactionId}/attachments", fileName, contentType, content);
        if (!r.Success || r.Data is null) return r;
        // The API answers with metadata only; the caller already holds the bytes.
        r.Data.TransactionId = transactionId;
        r.Data.FileContent = content;
        return r;
    }

    public Task<OperationResult> DeleteAsync(int attachmentId) => api.SendAsync(HttpMethod.Delete, $"attachments/{attachmentId}");
}

public class ApiTransactionRuleService(ApiHttpClient api) : ITransactionRuleService
{
    public Task<OperationResult<List<TransactionRuleDto>>> GetAllAsync() => api.GetAsync<List<TransactionRuleDto>>("rules");
    public Task<OperationResult<TransactionRuleDto>> GetByIdAsync(int id) => api.GetAsync<TransactionRuleDto>($"rules/{id}");
    public Task<OperationResult<bool>> CreateAsync(TransactionRuleDto dto) => api.SendAsync<bool>(HttpMethod.Post, "rules", dto);
    public Task<OperationResult<bool>> UpdateAsync(TransactionRuleDto dto) => api.SendAsync<bool>(HttpMethod.Put, $"rules/{dto.Id}", dto);
    public Task<OperationResult<bool>> DeleteAsync(int id) => api.SendAsync<bool>(HttpMethod.Delete, $"rules/{id}");
    public Task<OperationResult<bool>> ToggleEnabledAsync(int id, bool enabled) => api.SendAsync<bool>(HttpMethod.Put, $"rules/{id}/enabled", new { enabled });
    public Task<OperationResult<int>> ApplyRulesAsync() => api.SendAsync<int>(HttpMethod.Post, "rules/apply");
    public Task<OperationResult<int>> ApplyRuleAsync(int ruleId) => api.SendAsync<int>(HttpMethod.Post, $"rules/{ruleId}/apply");
    public Task<OperationResult<RulePreviewDto>> PreviewAsync(int? ruleId) => api.GetAsync<RulePreviewDto>(ruleId is null ? "rules/preview" : $"rules/preview?ruleId={ruleId}");
    public Task ApplyRulesToNewTransactionAsync(int transactionId) => api.SendAsync(HttpMethod.Post, $"rules/apply-to-transaction/{transactionId}");
    public Task<OperationResult> ReorderAsync(List<int> orderedIds) => api.SendAsync(HttpMethod.Put, "rules/order", new { orderedIds });
}

