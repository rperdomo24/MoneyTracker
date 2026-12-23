using Microsoft.EntityFrameworkCore;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;

namespace MoneyTracker.Infrastructure.Persistence
{
    internal static class CardStatementQueries
    {
        /// <summary>
        /// Debt at the cut minus everything credited since. Zero or less means the statement is paid.
        /// An opening balance counts as debt at the cut even if it was typed in later: it is debt that already existed.
        /// </summary>
        public static async Task<decimal> StatementUnpaidAsync(this IQueryable<Transaction> accountTransactions, DateTime cutEndUtc)
        {
            var atCut = accountTransactions.Where(t => t.Date < cutEndUtc
                || (t.Category != null && t.Category.SystemCategoryCode == SystemCategoryCodes.InitialBalanceExpense));
            var debt = -(await atCut.SumAsync(t => (decimal?)t.Amount) ?? 0m);
            var paid = await accountTransactions
                .Where(t => t.Date >= cutEndUtc && t.Amount > 0)
                .SumAsync(t => (decimal?)t.Amount) ?? 0m;
            return debt - paid;
        }
    }
}
