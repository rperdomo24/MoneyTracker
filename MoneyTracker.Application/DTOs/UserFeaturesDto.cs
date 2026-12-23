namespace MoneyTracker.Application.DTOs
{
    public class UserFeaturesDto
    {
        public Guid UserId { get; set; }
        public string Email { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public List<string> Features { get; set; } = [];
    }
}
