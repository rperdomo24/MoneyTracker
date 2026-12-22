using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Enums.Filters;

namespace MoneyTracker.Application.Common.Reports
{
    /// <summary>What a movements PDF header says besides the rows: title, who asked and the filters as chips.</summary>
    public sealed record PdfContext(string Title, string? UserName = null, IReadOnlyList<string>? Filters = null);

    public static class ReportFilterChips
    {
        public static List<string> From(TransactionFilterDto f)
        {
            var chips = new List<string>
            {
                f.TimePeriod switch
                {
                    TimePeriodFilter.AllTime => "Todo el tiempo",
                    TimePeriodFilter.LastMonth => "Mes pasado",
                    TimePeriodFilter.ThisMonth => "Este mes",
                    TimePeriodFilter.ThisYear => "Este año",
                    TimePeriodFilter.Last7Days => "Últimos 7 días",
                    TimePeriodFilter.Last30Days => "Últimos 30 días",
                    TimePeriodFilter.Last90Days => "Últimos 90 días",
                    TimePeriodFilter.Q1ThisMonth => "Primera quincena",
                    TimePeriodFilter.Q2ThisMonth => "Segunda quincena",
                    _ => "Período personalizado"
                },
                f.AccountIds.Count == 0 ? "Todas las cuentas" : f.AccountIds.Count == 1 ? "1 cuenta" : $"{f.AccountIds.Count} cuentas",
                f.CategoryIds.Count == 0 ? "Todas las categorías" : f.CategoryIds.Count == 1 ? "1 categoría" : $"{f.CategoryIds.Count} categorías"
            };
            if (f.Types.Count > 0)
                chips.Add(string.Join(" y ", f.Types.Select(t => t switch
                {
                    CategoryTypeEnum.Income => "Ingresos",
                    CategoryTypeEnum.Expense => "Gastos",
                    _ => "Transferencias"
                })));
            if (!string.IsNullOrWhiteSpace(f.SearchText)) chips.Add($"“{f.SearchText.Trim()}”");
            return chips;
        }
    }
}
