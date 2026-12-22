namespace MoneyTracker.Domain.Entities
{
    public class LoanPayment
    {
        public int Id { get; set; }
        public int LoanId { get; set; }
        public Loan Loan { get; set; } = null!;
        public int? TransactionId { get; set; }
        public Transaction? Transaction { get; set; }
        public decimal Amount { get; set; }
        public DateTime Date { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public bool IsDeleted { get; set; } = false;
        public DateTime? DeletedAt { get; set; }
        // True when the payment was deleted along with its transaction (so undoing the transaction restores it); false when deleted by hand.
        public bool DeletedWithTransaction { get; set; } = false;
    }
}
