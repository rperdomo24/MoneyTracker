using System.ComponentModel.DataAnnotations;

namespace MoneyTracker.Domain.Entities
{
    // Not tenant-filtered: refresh runs before any tenant context exists.
    public class RefreshToken
    {
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid UserId { get; set; }
        public Guid TenantId { get; set; }

        [Required]
        [MaxLength(128)]
        public string TokenHash { get; set; } = string.Empty;

        public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
        public DateTime ExpiresAtUtc { get; set; }
        public DateTime? RevokedAtUtc { get; set; }

        [MaxLength(128)]
        public string? ReplacedByTokenHash { get; set; }

        [MaxLength(64)]
        public string? CreatedByIp { get; set; }

        [MaxLength(256)]
        public string? UserAgent { get; set; }
    }
}
