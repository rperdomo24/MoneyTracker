using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs;

namespace MoneyTracker.Application.Interfaces
{
    /// <summary>Every answer is read from the database: nothing the client holds (cookie, token) grants a feature.</summary>
    public interface IFeatureService
    {
        /// <summary>The current user's role and features. Admins may manage everyone else's.</summary>
        Task<OperationResult<UserFeaturesDto>> GetMineAsync();
        /// <summary>Creates the roles, promotes the configured admins and gives Basic to anyone without a role.</summary>
        Task<OperationResult> EnsureRolesAsync();
        Task<OperationResult> AssignBasicRoleAsync(Guid userId);
        Task<OperationResult<bool>> TenantHasAsync(Guid tenantId, string feature);
        Task<OperationResult<IReadOnlyList<UserFeaturesDto>>> ListUsersAsync();
        Task<OperationResult> SetAsync(Guid userId, string feature, bool enabled);
    }
}
