namespace MoneyTracker.Application.DTOs.Auth
{
    public class UserInvitationDto
    {
        public string Email { get; set; } = string.Empty;
        /// <summary>Pending, Accepted or Expired.</summary>
        public string Status { get; set; } = string.Empty;
        public DateTime? LastSentAtUtc { get; set; }
        public DateTime ExpiresAtUtc { get; set; }
        public DateTime? AcceptedAtUtc { get; set; }
    }
}
