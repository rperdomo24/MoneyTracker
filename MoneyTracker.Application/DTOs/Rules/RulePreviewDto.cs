namespace MoneyTracker.Application.DTOs.Rules
{
    /// <summary>What applying rules would change, without changing it.</summary>
    public class RulePreviewDto
    {
        public int Count { get; set; }
        public List<RulePreviewItemDto> Sample { get; set; } = [];
    }

    public record RulePreviewItemDto(int TransactionId, DateTime Date, string Name, decimal Amount);
}
