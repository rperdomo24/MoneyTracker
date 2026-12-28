using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using MoneyTracker.Application.DTOs.Reports;

namespace MoneyTracker.Application.Common.Reports
{
    /// <summary>
    /// What the range analysis sends to the AI and the figures it shows. Sums are done here, never by the model.
    /// Titles, notes, account, card and bank names never leave: only category, type, amount, date and, for expenses, the merchant.
    /// </summary>
    public static class RangeAnalysisData
    {
        public const int MaxMovements = 600;

        private static readonly string[] Months =
            ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
        private static readonly Regex Emails = new(@"\S+@\S+", RegexOptions.Compiled);
        private static readonly Regex LongNumbers = new(@"\d[\d\s\-]{2,}\d", RegexOptions.Compiled);

        public static string Scrub(string? text) => LongNumbers.Replace(Emails.Replace(text ?? string.Empty, ""), "").Trim();

        /// <summary>Months that start and end inside the range and are already over.</summary>
        public static List<DateOnly> CompleteMonths(DateOnly from, DateOnly to, DateOnly today)
        {
            var months = new List<DateOnly>();
            for (var m = new DateOnly(from.Year, from.Month, 1); m <= to; m = m.AddMonths(1))
            {
                var last = m.AddMonths(1).AddDays(-1);
                if (m >= from && last <= to && last < today) months.Add(m);
            }
            return months;
        }

        public static object Payload(DateRangeReportDto report, DateOnly today) => new
        {
            from = report.From.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            to = report.To.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            completeMonths = CompleteMonths(report.From, report.To, today).Count,
            totalMovements = report.Transactions.Count,
            months = ByMonth(report).Select(m => new { month = m.Month.ToString("yyyy-MM", CultureInfo.InvariantCulture), m.Income, m.Expense }),
            movements = report.Transactions.OrderByDescending(t => t.Date).Take(MaxMovements).Select(t => new
            {
                date = t.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                type = t.IsExpense ? "gasto" : "ingreso",
                category = Scrub(t.CategoryName),
                // Income comes from people or employers: their names are not sent.
                merchant = t.IsExpense ? Scrub(t.Merchant) : "",
                amount = Math.Abs(t.Amount)
            })
        };

        public static string Header(DateRangeReportDto report, DateOnly today)
        {
            var complete = CompleteMonths(report.From, report.To, today).Count;
            var count = report.Transactions.Count;
            var line = $"**{complete} {(complete == 1 ? "mes completo" : "meses completos")} · {count} {(count == 1 ? "movimiento" : "movimientos")}**";
            if (complete < 3) line += "\nCon menos de 3 meses completos, tómalo como preliminar.";
            if (count > MaxMovements) line += $"\nLa IA solo leyó los {MaxMovements} más recientes; las tablas incluyen todos.";
            return line;
        }

        public static string Tables(DateRangeReportDto report, DateOnly today)
        {
            var complete = CompleteMonths(report.From, report.To, today);
            var text = new StringBuilder("## Por mes\n| Mes | Ingreso | Gasto | Neto |\n| --- | --- | --- | --- |\n");
            foreach (var m in ByMonth(report))
                text.Append($"| {Months[m.Month.Month - 1]} {m.Month.Year}{(complete.Contains(m.Month) ? "" : " (parcial)")} | {Money(m.Income)} | {Money(m.Expense)} | {Money(m.Income - m.Expense)} |\n");

            var categories = report.Transactions.Where(t => t.IsExpense)
                .GroupBy(t => t.CategoryName)
                .Select(g => new
                {
                    Name = g.Key.Replace('|', '/'),
                    Total = g.Sum(t => Math.Abs(t.Amount)),
                    InComplete = g.Where(t => complete.Contains(MonthOf(t.Date))).Sum(t => Math.Abs(t.Amount))
                })
                .OrderByDescending(c => c.Total);

            text.Append("\n## Gasto por categoría\n| Categoría | Total | Promedio por mes completo |\n| --- | --- | --- |\n");
            foreach (var c in categories)
                text.Append($"| {c.Name} | {Money(c.Total)} | {(complete.Count > 0 ? Money(c.InComplete / complete.Count) : "—")} |\n");

            return text.ToString();
        }

        private static DateOnly MonthOf(DateTime date) => new(date.Year, date.Month, 1);

        private static string Money(decimal value) => (value < 0 ? "−$" : "$") + Math.Abs(value).ToString("N2", CultureInfo.InvariantCulture);

        private static IEnumerable<(DateOnly Month, decimal Income, decimal Expense)> ByMonth(DateRangeReportDto report) =>
            report.Transactions.GroupBy(t => MonthOf(t.Date)).OrderBy(g => g.Key)
                .Select(g => (g.Key, g.Where(t => !t.IsExpense).Sum(t => Math.Abs(t.Amount)), g.Where(t => t.IsExpense).Sum(t => Math.Abs(t.Amount))));
    }
}
