using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Budgets;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Account;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Interfaces;

namespace MoneyTracker.Application.Services
{
    // A budget from what was really spent: no AI, no invented cuts.
    public class BudgetProposalService : IBudgetProposalService
    {
        private const int MaxMonths = 6;

        private readonly ITransactionRepository _transactions;
        private readonly ICategoryRepository _categories;
        private readonly IAccountRepository _accounts;
        private readonly IBudgetService _budgets;
        private readonly ITimeZoneService _timeZone;
        private readonly ILogger<BudgetProposalService> _logger;

        public BudgetProposalService(ITransactionRepository transactions, ICategoryRepository categories, IAccountRepository accounts,
            IBudgetService budgets, ITimeZoneService timeZone, ILogger<BudgetProposalService> logger)
        {
            _transactions = transactions;
            _categories = categories;
            _accounts = accounts;
            _budgets = budgets;
            _timeZone = timeZone;
            _logger = logger;
        }

        public async Task<OperationResult<BudgetProposalDto>> GetAsync()
        {
            try
            {
                var now = _timeZone.GetLocalTimeInConfiguredTimeZone();
                var thisMonth = new DateTime(now.Year, now.Month, 1);
                // One extra month tells whether the oldest one in the window is whole.
                var history = await _transactions.GetFilteredAsync(
                    _timeZone.ConvertToUtc(thisMonth.AddMonths(-MaxMonths - 1)), _timeZone.ConvertToUtc(thisMonth), [], [], skipSorting: true);

                var moves = history
                    .Where(t => t.TransferPairId == null && t.Category != null && t.Category.Type != CategoryTypeEnum.Transfer
                             && !SystemCategoryCodes.IsNeutral(t.Category.SystemCategoryCode))
                    .Select(t => (Month: MonthOf(_timeZone.ConvertFromUtc(t.Date)), Day: _timeZone.ConvertFromUtc(t.Date).Day, T: t))
                    .ToList();
                if (moves.Count == 0)
                    return OperationResult<BudgetProposalDto>.Fail("Not enough history to propose a budget.");

                // A history that starts late in a month does not make that month comparable.
                var first = moves.Min(m => m.Month);
                if (moves.Where(m => m.Month == first).Min(m => m.Day) > 7) first = first.AddMonths(1);
                if (first < thisMonth.AddMonths(-MaxMonths)) first = thisMonth.AddMonths(-MaxMonths);

                var months = new List<DateTime>();
                for (var m = first; m < thisMonth; m = m.AddMonths(1)) months.Add(m);
                if (months.Count == 0)
                    return OperationResult<BudgetProposalDto>.Fail("Not enough history to propose a budget.");

                var used = moves.Where(m => m.Month >= first).ToList();
                var (income, estimate) = Income(used.Where(m => m.T.Category!.Type == CategoryTypeEnum.Income).Select(m => (m.Month, m.T)).ToList(), months);

                var categories = (await _categories.GetAllAsync()).ToList();
                var parents = categories.Where(c => c.ParentId != null).Select(c => c.ParentId!.Value).ToHashSet();
                var existing = await _budgets.GetMonthlyWithUsageAsync(now.Year, now.Month);
                var budgeted = (existing.Data ?? []).ToDictionary(b => b.Budget.CategoryId, b => b.Budget.Amount);

                var lines = used.Where(m => m.T.Category!.Type == CategoryTypeEnum.Expense)
                    .GroupBy(m => m.T.CategoryId)
                    .Select(g =>
                    {
                        var perMonth = months.Select(month => g.Where(m => m.Month == month).Sum(m => Math.Abs(m.T.Amount))).ToList();
                        var average = perMonth.Sum() / months.Count;
                        var nonMonthly = months.Count > 1 && perMonth.Count(v => v > 0) * 2 <= months.Count;
                        var category = g.First().T.Category!;
                        return new BudgetProposalLineDto
                        {
                            CategoryId = g.Key,
                            Name = category.Name,
                            Average = Math.Round(average, 2),
                            Proposed = Math.Ceiling(nonMonthly ? average : Median(perMonth)),
                            NonMonthly = nonMonthly,
                            Existing = budgeted.TryGetValue(g.Key, out var amount) ? amount : null,
                            CanCreate = !parents.Contains(g.Key) && category.SystemCategoryCode == null
                        };
                    })
                    .Where(l => l.Proposed > 0)
                    .OrderByDescending(l => l.Proposed)
                    .ToList();

                var debt = -(await _accounts.GetAllAsync()).Where(a => a.Type == AccountType.Credit && a.Balance < 0).Sum(a => a.Balance);

                return OperationResult<BudgetProposalDto>.Ok(new BudgetProposalDto
                {
                    Year = now.Year, Month = now.Month, MonthsUsed = months.Count,
                    Income = income, IncomeIsEstimate = estimate, CardDebt = debt, Lines = lines
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error building the budget proposal");
                return OperationResult<BudgetProposalDto>.Fail(OperationMessages.UnexpectedError);
            }
        }

        // Fixed income: categories paid every month in similar amounts. Without any, the lowest month.
        private static (decimal Amount, bool Estimate) Income(List<(DateTime Month, Transaction T)> moves, List<DateTime> months)
        {
            decimal Sum(IEnumerable<(DateTime Month, Transaction T)> list, DateTime month) => list.Where(m => m.Month == month).Sum(m => Math.Abs(m.T.Amount));

            var steady = months.Count < 2 ? [] : moves.GroupBy(m => m.T.CategoryId)
                .Select(g => months.Select(month => Sum(g, month)).ToList())
                .Where(v => v.Min() > 0 && v.Max() <= v.Min() * 1.5m)
                .ToList();

            return steady.Count > 0
                ? (Math.Round(steady.Sum(Median), 2), false)
                : (months.Min(month => Sum(moves, month)), true);
        }

        private static decimal Median(List<decimal> values)
        {
            var sorted = values.Order().ToList();
            var mid = sorted.Count / 2;
            return sorted.Count % 2 == 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
        }

        private static DateTime MonthOf(DateTime date) => new(date.Year, date.Month, 1);
    }
}
