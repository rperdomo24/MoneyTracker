namespace MoneyTracker.Application.DTOs.Budgets
{
    public class BudgetProposalDto
    {
        /// <summary>The month the proposed budgets are for.</summary>
        public int Year { get; set; }
        public int Month { get; set; }

        /// <summary>Past months the figures come from.</summary>
        public int MonthsUsed { get; set; }
        public decimal Income { get; set; }
        /// <summary>No income repeats every month, so Income is the lowest month.</summary>
        public bool IncomeIsEstimate { get; set; }
        public decimal CardDebt { get; set; }
        public List<BudgetProposalLineDto> Lines { get; set; } = new();
    }

    public class BudgetProposalLineDto
    {
        public int CategoryId { get; set; }
        public string Name { get; set; } = string.Empty;
        public decimal Average { get; set; }
        public decimal Proposed { get; set; }
        /// <summary>Not paid most months: Proposed is what to set aside each month.</summary>
        public bool NonMonthly { get; set; }
        public decimal? Existing { get; set; }
        /// <summary>False for parent and system categories, which cannot take a new budget.</summary>
        public bool CanCreate { get; set; }
    }
}
