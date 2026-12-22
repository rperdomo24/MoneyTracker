using MoneyTracker.Application.DTOs.Auth;
using MoneyTracker.Domain.Entities;

namespace MoneyTracker.Application.Mappers
{
    public static class UserInvitationMapper
    {
        public static UserInvitationDto MapToDto(this UserInvitation invitation, DateTime utcNow) => new()
        {
            Email = invitation.Email,
            Status = invitation.AcceptedAtUtc is not null ? "Accepted" : invitation.ExpiresAtUtc <= utcNow ? "Expired" : "Pending",
            LastSentAtUtc = invitation.LastSentAtUtc,
            ExpiresAtUtc = invitation.ExpiresAtUtc,
            AcceptedAtUtc = invitation.AcceptedAtUtc
        };
    }
}
