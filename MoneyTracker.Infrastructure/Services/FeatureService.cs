using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Infrastructure.Persistence;

namespace MoneyTracker.Infrastructure.Services
{
    /// <summary>
    /// Roles are Identity roles. Per-user switches live in AspNetUserClaims as "feature:{name}" = on|off
    /// (rows are switched, never deleted). ApplicationSettings:InvitationAdmins only bootstraps the first admins.
    /// </summary>
    public class FeatureService : IFeatureService
    {
        private const string Prefix = "feature:";
        private const string On = "on";
        private const string Off = "off";

        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ICurrentUserService _currentUser;
        private readonly ILogger<FeatureService> _logger;
        private readonly HashSet<string> _initialAdmins;

        public FeatureService(IServiceScopeFactory scopeFactory, ICurrentUserService currentUser,
            IOptions<ApplicationSettings> settings, ILogger<FeatureService> logger)
        {
            _scopeFactory = scopeFactory;
            _currentUser = currentUser;
            _logger = logger;
            _initialAdmins = new HashSet<string>(
                settings.Value.InvitationAdmins.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
                StringComparer.OrdinalIgnoreCase);
        }

        public async Task<OperationResult<UserFeaturesDto>> GetMineAsync()
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();

            var me = await FindCurrentAsync(db);
            if (me is null) return OperationResult<UserFeaturesDto>.Fail("User not found.");

            return OperationResult<UserFeaturesDto>.Ok((await ToDtosAsync(db, [me]))[0], OperationMessages.DataRetrieved);
        }

        public async Task<OperationResult<bool>> TenantHasAsync(Guid tenantId, string feature)
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();

            var users = await db.Users.AsNoTracking().Where(u => u.TenantId == tenantId).ToListAsync();
            return OperationResult<bool>.Ok((await ToDtosAsync(db, users)).Any(u => u.Features.Contains(feature)));
        }

        public async Task<OperationResult<IReadOnlyList<UserFeaturesDto>>> ListUsersAsync()
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();

            if (await FindAdminAsync(db) is null)
                return OperationResult<IReadOnlyList<UserFeaturesDto>>.Fail(OperationMessages.FeatureAdminOnly);

            var users = await db.Users.AsNoTracking().OrderBy(u => u.Email).ToListAsync();
            return OperationResult<IReadOnlyList<UserFeaturesDto>>.Ok(await ToDtosAsync(db, users), OperationMessages.DataRetrieved);
        }

        public async Task<OperationResult> SetAsync(Guid userId, string feature, bool enabled)
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();

            var me = await FindAdminAsync(db);
            if (me is null) return OperationResult.Fail(OperationMessages.FeatureAdminOnly);
            if (AppFeatures.All.All(f => f.Key != feature)) return OperationResult.Fail("Unknown feature.");
            if (!await db.Users.AnyAsync(u => u.Id == userId)) return OperationResult.Fail("User not found.");

            var type = Prefix + feature;
            var rows = await db.UserClaims.Where(c => c.UserId == userId && c.ClaimType == type).ToListAsync();
            if (rows.Count == 0)
                db.UserClaims.Add(new IdentityUserClaim<Guid> { UserId = userId, ClaimType = type, ClaimValue = enabled ? On : Off });
            else
                rows.ForEach(r => r.ClaimValue = enabled ? On : Off);
            await db.SaveChangesAsync();

            _logger.LogInformation("Feature {Feature} set to {Enabled} for user {UserId} by {AdminId}", feature, enabled, userId, me.Id);
            return OperationResult.Ok(OperationMessages.Updated);
        }

        public async Task<OperationResult> EnsureRolesAsync()
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();

            var admin = await EnsureRoleAsync(db, AppRoles.Admin);
            var basic = await EnsureRoleAsync(db, AppRoles.Basic);
            var assigned = await db.UserRoles.AsNoTracking().ToListAsync();

            foreach (var user in await db.Users.AsNoTracking().ToListAsync())
            {
                // An unconfirmed address proves nothing about who owns it.
                var isInitialAdmin = user.EmailConfirmed && user.Email is not null && _initialAdmins.Contains(user.Email);
                if (isInitialAdmin && !assigned.Any(r => r.UserId == user.Id && r.RoleId == admin.Id))
                    db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = user.Id, RoleId = admin.Id });
                else if (!isInitialAdmin && assigned.All(r => r.UserId != user.Id))
                    db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = user.Id, RoleId = basic.Id });
            }

            await db.SaveChangesAsync();
            return OperationResult.Ok();
        }

        public async Task<OperationResult> AssignBasicRoleAsync(Guid userId)
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<MoneyTrackerDbContext>();

            var basic = await EnsureRoleAsync(db, AppRoles.Basic);
            if (!await db.UserRoles.AnyAsync(r => r.UserId == userId))
                db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = basic.Id });
            await db.SaveChangesAsync();
            return OperationResult.Ok();
        }

        private static async Task<IdentityRole<Guid>> EnsureRoleAsync(MoneyTrackerDbContext db, string name)
        {
            // Same casing as LowerInvariantLookupNormalizer, so Identity finds these roles too.
            var normalized = name.ToLowerInvariant();
            var role = await db.Roles.SingleOrDefaultAsync(r => r.NormalizedName == normalized);
            if (role is null)
            {
                role = new IdentityRole<Guid> { Id = Guid.NewGuid(), Name = name, NormalizedName = normalized };
                db.Roles.Add(role);
                await db.SaveChangesAsync();
            }
            return role;
        }

        private async Task<ApplicationUser?> FindCurrentAsync(MoneyTrackerDbContext db) =>
            _currentUser.UserId is { } id ? await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Id == id) : null;

        private async Task<ApplicationUser?> FindAdminAsync(MoneyTrackerDbContext db) =>
            await FindCurrentAsync(db) is { } me && (await ToDtosAsync(db, [me]))[0].Role == AppRoles.Admin ? me : null;

        private static async Task<List<UserFeaturesDto>> ToDtosAsync(MoneyTrackerDbContext db, IReadOnlyList<ApplicationUser> users)
        {
            var ids = users.Select(u => u.Id).ToList();
            var admins = (await (
                from userRole in db.UserRoles
                join role in db.Roles on userRole.RoleId equals role.Id
                where ids.Contains(userRole.UserId) && role.Name == AppRoles.Admin
                select userRole.UserId).ToListAsync()).ToHashSet();
            var switches = (await db.UserClaims.AsNoTracking()
                    .Where(c => ids.Contains(c.UserId) && c.ClaimType!.StartsWith(Prefix)).ToListAsync())
                .ToLookup(c => c.UserId);

            return users.Select(user =>
            {
                var role = admins.Contains(user.Id) ? AppRoles.Admin : AppRoles.Basic;
                return new UserFeaturesDto
                {
                    UserId = user.Id,
                    Email = user.Email ?? string.Empty,
                    Role = role,
                    Features = AppFeatures.All
                        .Where(f => f.IsOn(role, switches[user.Id].FirstOrDefault(c => c.ClaimType == Prefix + f.Key) is { } c ? c.ClaimValue == On : null))
                        .Select(f => f.Key).ToList()
                };
            }).ToList();
        }
    }
}
