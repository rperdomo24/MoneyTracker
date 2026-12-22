using MoneyTracker.Application.DTOs.Loans;
using MoneyTracker.Domain.Enums.Loans;

namespace MoneyTracker.Application.Common.Reports
{
    public enum LoanBadge { Active, Overdue, Paid, Forgiven }
    public enum InstallmentBadge { Paid, Partial, Pending, Overdue }

    public sealed record StatementInstallment(int Number, DateTime DueDate, decimal Expected, decimal Paid, decimal Pending, InstallmentBadge Badge);
    public sealed record StatementPayment(DateTime Date, string? Note, decimal Amount);
    /// <summary>The first installment still owed: <see cref="Late"/> when its due date is before today.</summary>
    public sealed record StatementNextInstallment(int Number, decimal Pending, DateTime DueDate, bool Late, decimal PaidSoFar);

    public sealed record StatementLoan(
        string Title, string Subtitle, LoanBadge Badge, decimal Principal, string Interest, decimal TotalOwed, decimal Paid, decimal Pending,
        decimal ProgressFraction, StatementNextInstallment? Next, IReadOnlyList<StatementInstallment> Installments, IReadOnlyList<StatementPayment> Payments);

    /// <summary>What the loan statement PDF shows for one contact: the sums across their loans, and a block per loan.</summary>
    public sealed class LoanStatement
    {
        public string Contact { get; private init; } = string.Empty;
        public decimal TotalLent { get; private init; }
        public decimal TotalPaid { get; private init; }
        public decimal TotalPending { get; private init; }
        public IReadOnlyList<StatementLoan> Loans { get; private init; } = [];

        public static LoanStatement Build(IEnumerable<LoanDto> loans, DateTime todayLocal)
        {
            var list = loans.ToList();
            return new LoanStatement
            {
                Contact = list.FirstOrDefault()?.ContactName ?? string.Empty,
                TotalLent = list.Sum(l => l.PrincipalAmount),
                TotalPaid = list.Sum(l => l.TotalPaid),
                TotalPending = list.Sum(l => l.Balance),
                Loans = list.Select(l => ToLoan(l, todayLocal)).ToList()
            };
        }

        private static StatementLoan ToLoan(LoanDto l, DateTime today)
        {
            var installments = l.Installments
                .OrderBy(i => i.InstallmentNumber)
                .Select(i => new StatementInstallment(i.InstallmentNumber, i.DueDate, i.ExpectedAmount, i.PaidAmount, i.PendingAmount, InstallmentBadgeOf(i)))
                .ToList();

            var count = l.NumberOfInstallments ?? installments.Count;
            var subtitle = $"Prestado el {SpanishDateFormatter.FormatShort(l.StartDate)}"
                + (count > 0 ? $" · {Installments(count, l.PaymentFrequency)}" : string.Empty);

            var badge = l.Status switch
            {
                LoanStatus.Forgiven => LoanBadge.Forgiven,
                LoanStatus.PaidOff => LoanBadge.Paid,
                _ => l.IsOverdue ? LoanBadge.Overdue : LoanBadge.Active
            };

            // Only a running loan promises a next payment.
            StatementNextInstallment? next = null;
            if (l.Status == LoanStatus.Active)
            {
                var due = l.Installments.Where(i => !i.IsPaid && i.PendingAmount > 0).OrderBy(i => i.InstallmentNumber).FirstOrDefault();
                if (due is not null) next = new StatementNextInstallment(due.InstallmentNumber, due.PendingAmount, due.DueDate, due.DueDate.Date < today.Date, due.PaidAmount);
            }

            var progress = l.TotalOwed > 0 ? Math.Clamp(l.TotalPaid / l.TotalOwed, 0, 1) : (l.Status == LoanStatus.PaidOff ? 1 : 0);

            return new StatementLoan(
                string.IsNullOrWhiteSpace(l.Description) ? "Préstamo" : l.Description.Trim(), subtitle, badge,
                l.PrincipalAmount, $"{l.InterestRate:0.##} %", l.TotalOwed, l.TotalPaid, l.Balance, progress, next, installments,
                l.Payments.OrderBy(p => p.Date).Select(p => new StatementPayment(p.Date, p.Notes, p.Amount)).ToList());
        }

        // Paid wins over overdue: a settled installment that was late once is not late now.
        private static InstallmentBadge InstallmentBadgeOf(LoanInstallmentDto i) =>
            i.IsPaid ? InstallmentBadge.Paid : i.IsOverdue ? InstallmentBadge.Overdue : i.IsPartiallyPaid ? InstallmentBadge.Partial : InstallmentBadge.Pending;

        private static string Installments(int count, PaymentFrequency? frequency)
        {
            var (one, many) = frequency switch
            {
                PaymentFrequency.Weekly => ("semanal", "semanales"),
                PaymentFrequency.Biweekly => ("quincenal", "quincenales"),
                _ => ("mensual", "mensuales")
            };
            return count == 1 ? $"1 cuota {one}" : $"{count} cuotas {many}";
        }

        public static string BadgeLabel(LoanBadge b) => b switch { LoanBadge.Active => "Activo", LoanBadge.Overdue => "Vencido", LoanBadge.Paid => "Pagado", _ => "Condonado" };
        public static string BadgeLabel(InstallmentBadge b) => b switch { InstallmentBadge.Paid => "Pagada", InstallmentBadge.Partial => "Parcial", InstallmentBadge.Overdue => "Vencida", _ => "Pendiente" };
    }
}
