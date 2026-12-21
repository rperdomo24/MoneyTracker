using System.Security.Claims;
using MoneyTracker.Application.Constants;
using MoneyTracker.Application.Interfaces;

namespace MoneyTracker.Api.Services;

// Reads user/tenant from the JWT principal so existing Application services stay unchanged.
public class ClaimsCurrentUserService(IHttpContextAccessor accessor) : ICurrentUserService, ITenantContext
{
    private ClaimsPrincipal? User => accessor.HttpContext?.User;

    public Guid? UserId => Guid.TryParse(User?.FindFirstValue("sub"), out var id) ? id : null;

    public Guid? TenantId => Guid.TryParse(User?.FindFirstValue(CustomClaimTypes.TenantId), out var id) ? id : null;

    public bool IsAuthenticated => User?.Identity?.IsAuthenticated == true;
}
