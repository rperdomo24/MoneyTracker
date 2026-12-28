using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Budgets;

namespace MoneyTracker.Application.Interfaces
{
    public interface IBudgetProposalService
    {
        Task<OperationResult<BudgetProposalDto>> GetAsync();
    }
}
