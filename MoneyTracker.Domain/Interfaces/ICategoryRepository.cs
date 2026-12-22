using MoneyTracker.Domain.Entities;

namespace MoneyTracker.Domain.Interfaces
{
    public interface ICategoryRepository
    {
        Task<List<Category>> GetAllAsync();
        Task<Category?> GetByIdAsync(int id);
        Task AddAsync(Category category);
        Task UpdateAsync(Category category);
        Task DeleteAsync(int id);
        Task<bool> ExistsAsync(string name, int? excludeId = null);
        Task<List<Category>> GetAllAsync(bool includeChildren, bool incluideSystem);
        Task<bool> HasBudgetsAsync(int categoryId);
        Task<HashSet<int>> GetUsedCategoryIdsAsync();
        Task<Dictionary<int, int>> GetTransactionCountsByCategoryAsync();
        Task<Dictionary<int, int>> GetUsageCountsAsync(DateTime sinceUtc);
        Task MergeAsync(int sourceId, int targetId, IReadOnlyCollection<int> transactionIdsToMove, bool isFullMerge);
        Task<List<(int Year, int Month, decimal Amount, bool WillBeDropped)>> GetBudgetMergePreviewAsync(int sourceId, int targetId);
    }
}
