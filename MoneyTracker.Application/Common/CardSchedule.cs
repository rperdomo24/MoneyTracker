namespace MoneyTracker.Application.Common
{
    /// <summary>The one place that decides when a credit card has to be paid.</summary>
    public static class CardSchedule
    {
        /// <summary>Last cut already closed: the most recent cut day strictly before today.</summary>
        public static DateOnly LastCut(int cutDay, DateOnly today)
        {
            var cut = OnDay(today, cutDay);
            return cut < today ? cut : OnDay(today.AddMonths(-1), cutDay);
        }

        /// <param name="statementUnpaid">What is still owed from the last closed statement.</param>
        public static DateOnly? NextPaymentDate(int? cutDay, int? paymentDay, DateOnly today, decimal statementUnpaid)
        {
            if (paymentDay is not int pay) return null;

            if (cutDay is not int cut)
            {
                var thisMonth = OnDay(today, pay);
                return thisMonth >= today ? thisMonth : OnDay(today.AddMonths(1), pay);
            }

            // While the last statement is unpaid its due date stands, even if it has passed.
            var statement = LastCut(cut, today);
            if (statementUnpaid <= 0) statement = OnDay(statement.AddMonths(1), cut);

            var due = OnDay(statement, pay);
            return due > statement ? due : OnDay(statement.AddMonths(1), pay);
        }

        private static DateOnly OnDay(DateOnly month, int day)
            => new(month.Year, month.Month, Math.Min(day, DateTime.DaysInMonth(month.Year, month.Month)));
    }
}
