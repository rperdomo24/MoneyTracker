using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace MoneyTracker.Application.Common.Reports
{
    /// <summary>Download names from design/pdfs/README.md; lower-case, no accents, safe in a Content-Disposition header.</summary>
    public static partial class PdfFileNames
    {
        /// <summary>"movimientos_2026-12-01_a_2026-12-21.pdf" (one date when the list covers a single day, none when empty).</summary>
        public static string Transactions(DateTime? from, DateTime? to, string prefix = "movimientos")
        {
            if (from is null || to is null) return $"{prefix}.pdf";
            return from.Value.Date == to.Value.Date
                ? $"{prefix}_{Day(from.Value)}.pdf"
                : $"{prefix}_{Day(from.Value)}_a_{Day(to.Value)}.pdf";
        }

        /// <summary>"estado-de-cuenta_juan-perez_2026-12-22.pdf".</summary>
        public static string LoanStatement(string contact, DateTime todayLocal)
        {
            var slug = Slug(contact);
            return slug.Length == 0 ? $"estado-de-cuenta_{Day(todayLocal)}.pdf" : $"estado-de-cuenta_{slug}_{Day(todayLocal)}.pdf";
        }

        public static string Slug(string value)
        {
            var decomposed = value.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
            var plain = new string(decomposed.Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark).ToArray());
            return Dashes().Replace(NotSlug().Replace(plain, "-"), "-").Trim('-');
        }

        private static string Day(DateTime d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        [GeneratedRegex("[^a-z0-9]+")] private static partial Regex NotSlug();
        [GeneratedRegex("-{2,}")] private static partial Regex Dashes();
    }
}
