using MoneyTracker.Application.Common.Extensions;
using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Domain.Const;

namespace MoneyTracker.Application.Common.Reports
{
    public enum ReportRowKind { Income, Expense, Transfer, Adjustment }

    public sealed record TransactionReportRow(string Title, string? Detail, string Account, string Category, ReportRowKind Kind, string? TypeLabel, decimal Amount);

    /// <summary>One day of the list with what it spent and earned; transfers and adjustments are listed but never added.</summary>
    public sealed record TransactionReportDay(DateTime Date, decimal Expense, decimal Income, IReadOnlyList<TransactionReportRow> Rows);

    public sealed record CategoryTotal(string Name, decimal Amount);

    /// <summary>
    /// The numbers and rows a movements PDF shows. Totals come from here, never from the drawing code, and they ignore
    /// transfers between the user's own accounts and balance adjustments (design/pdfs/README.md).
    /// </summary>
    public sealed class TransactionReport
    {
        public const int TopCategories = 5;

        public IReadOnlyList<TransactionReportDay> Days { get; private init; } = [];
        public IReadOnlyList<CategoryTotal> Categories { get; private init; } = [];
        public decimal Income { get; private init; }
        /// <summary>Positive: what was spent.</summary>
        public decimal Expense { get; private init; }
        public decimal Net => Income - Expense;
        /// <summary>Net as a share of income, never below zero.</summary>
        public decimal SavingsFraction => Income > 0 ? Math.Max(0, Net / Income) : 0;
        public int Count { get; private init; }
        public DateTime? From { get; private init; }
        public DateTime? To { get; private init; }

        public static TransactionReport Build(IEnumerable<TransactionDto> transactions)
        {
            var rows = transactions.Select(t => (Date: t.Date.Date, Row: ToRow(t), Parent: ParentCategory(t))).ToList();

            var days = rows
                .GroupBy(r => r.Date)
                .OrderByDescending(g => g.Key)
                .Select(g => new TransactionReportDay(
                    g.Key,
                    g.Where(r => r.Row.Kind == ReportRowKind.Expense).Sum(r => Math.Abs(r.Row.Amount)),
                    g.Where(r => r.Row.Kind == ReportRowKind.Income).Sum(r => r.Row.Amount),
                    g.Select(r => r.Row).ToList()))
                .ToList();

            var categories = rows
                .Where(r => r.Row.Kind == ReportRowKind.Expense)
                .GroupBy(r => r.Parent)
                .Select(g => new CategoryTotal(g.Key, g.Sum(r => Math.Abs(r.Row.Amount))))
                .OrderByDescending(c => c.Amount)
                .ThenBy(c => c.Name, StringComparer.CurrentCultureIgnoreCase)
                .Take(TopCategories)
                .ToList();

            return new TransactionReport
            {
                Days = days,
                Categories = categories,
                Income = days.Sum(d => d.Income),
                Expense = days.Sum(d => d.Expense),
                Count = rows.Count,
                From = days.Count > 0 ? days[^1].Date : null,
                To = days.Count > 0 ? days[0].Date : null
            };
        }

        private static TransactionReportRow ToRow(TransactionDto t)
        {
            var title = FirstFilled(t.MerchantName, t.Name) ?? "Sin nombre";
            // The bank's own text, shown small under the name when it says something the name does not.
            var detail = string.IsNullOrWhiteSpace(t.Description) || string.Equals(t.Description.Trim(), title, StringComparison.OrdinalIgnoreCase)
                ? null
                : t.Description.Trim();
            var account = t.Account?.Name ?? string.Empty;
            var category = t.Category?.Name ?? "—";

            var code = t.Category?.SystemCategoryCode;
            if (t.IsTransfer())
                return new TransactionReportRow(title, detail, account, "—", ReportRowKind.Transfer, "Transferencia", t.Amount);
            if (code is SystemCategoryCodes.BalanceAdjustmentIncome or SystemCategoryCodes.BalanceAdjustmentExpense)
                return new TransactionReportRow(title, detail, account, "—", ReportRowKind.Adjustment, "Ajuste", t.Amount);
            if (code is SystemCategoryCodes.InitialBalanceIncome or SystemCategoryCodes.InitialBalanceExpense)
                return new TransactionReportRow(title, detail, account, "—", ReportRowKind.Adjustment, "Saldo inicial", t.Amount);

            return new TransactionReportRow(title, detail, account, category, t.Amount >= 0 ? ReportRowKind.Income : ReportRowKind.Expense, null, t.Amount);
        }

        // Top categories group by the parent so "Café" and "Restaurantes" do not scatter one "Comida" budget.
        private static string ParentCategory(TransactionDto t) => t.Category?.Parent?.Name ?? t.Category?.Name ?? "Sin categoría";

        private static string? FirstFilled(params string?[] values) => values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v))?.Trim();
    }
}
