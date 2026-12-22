using FluentAssertions;
using MoneyTracker.Application.Common;

namespace MoneyTracker.Tests.Services
{
    public class SpanishDateFormatterTests
    {
        private static readonly DateTime Now = new(2026, 12, 22, 12, 20, 0);

        [Theory]
        [InlineData(0, 0, "12:00 a. m.")]
        [InlineData(8, 0, "8:00 a. m.")]
        [InlineData(12, 30, "12:30 p. m.")]
        [InlineData(15, 5, "3:05 p. m.")]
        [InlineData(23, 59, "11:59 p. m.")]
        public void FormatTime_UsesTheTwelveHourClock(int hour, int minute, string expected) =>
            SpanishDateFormatter.FormatTime(new DateTime(2026, 12, 22, hour, minute, 0)).Should().Be(expected);

        [Fact]
        public void FormatDate_WritesTheSpanishMonth() =>
            SpanishDateFormatter.FormatDate(new DateTime(2026, 12, 29)).Should().Be("29 de diciembre de 2026");

        [Theory]
        [InlineData("2026-12-22 12:30", "hoy a las 12:30 p. m.")]
        [InlineData("2026-12-23 08:00", "mañana a las 8:00 a. m.")]
        [InlineData("2026-12-21 20:15", "ayer a las 8:15 p. m.")]
        [InlineData("2026-12-29 08:00", "29 de diciembre de 2026")]
        public void Format_IsRelativeOnlyAroundToday(string local, string expected) =>
            SpanishDateFormatter.Format(DateTime.Parse(local), Now).Should().Be(expected);

        [Fact]
        public void Format_ComparesCalendarDaysNotHours() =>
            // 1 minute past midnight is "tomorrow" even though it is 12 hours away.
            SpanishDateFormatter.Format(new DateTime(2026, 12, 23, 0, 1, 0), new DateTime(2026, 12, 22, 23, 59, 0)).Should().Be("mañana a las 12:01 a. m.");

        [Theory]
        [InlineData(0, "hoy")]
        [InlineData(1, "mañana")]
        [InlineData(3, "en 3 días")]
        [InlineData(10, "el 1 de enero de 2027")]
        [InlineData(-1, "el 21 de diciembre de 2026")]
        public void FormatDay_ReadsLikeASentence(int offsetDays, string expected) =>
            SpanishDateFormatter.FormatDay(Now.AddDays(offsetDays), Now).Should().Be(expected);
    }
}
