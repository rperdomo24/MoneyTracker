using System.Globalization;

namespace MoneyTracker.Application.Common
{
    /// <summary>Money as printed in reports: "$1,234.56", always "." for decimals whatever the server culture, and a real minus sign.</summary>
    public static class ReportFormat
    {
        private const string Minus = "−"; // U+2212, as in the design

        public static string Money(decimal value) => "$" + Math.Abs(value).ToString("N2", CultureInfo.InvariantCulture);

        /// <summary>"+$1,200.00" / "−$24.15"; zero has no sign.</summary>
        public static string Signed(decimal value) =>
            value == 0 ? Money(0) : (value > 0 ? "+" : Minus) + Money(value);

        public static string Percent(decimal fraction) => $"{(int)Math.Round(fraction * 100, MidpointRounding.AwayFromZero)} %";
    }
}
