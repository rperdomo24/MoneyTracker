namespace MoneyTracker.Application.DTOs
{
    public record AccountBalancePointDto(DateOnly Date, decimal Balance);

    public class AccountHistoryDto
    {
        public decimal In { get; set; }
        public decimal Out { get; set; }
        public int Count { get; set; }
        public List<AccountBalancePointDto> Points { get; set; } = [];
    }
}
