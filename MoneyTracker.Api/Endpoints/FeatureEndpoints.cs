using MoneyTracker.Application.Common;

namespace MoneyTracker.Api.Endpoints;

public record SetFeatureRequest(string Feature, bool Enabled);

public static class FeatureEndpoints
{
    public static IEndpointRouteBuilder MapFeatureEndpoints(this IEndpointRouteBuilder app)
    {
        // The service rejects non-owners, so the check cannot be skipped by another caller.
        var g = app.MapGroup("/api/v1/features").RequireAuthorization().WithTags("Features");
        g.MapGet("/users", async (IFeatureService s) => (await s.ListUsersAsync()).ToHttp());
        g.MapPut("/users/{userId:guid}", async (Guid userId, SetFeatureRequest r, IFeatureService s) =>
            (await s.SetAsync(userId, r.Feature, r.Enabled)).ToHttp());
        return app;
    }

    public static RouteGroupBuilder RequireFeature(this RouteGroupBuilder group, string feature)
    {
        group.AddEndpointFilter(async (context, next) =>
        {
            var mine = await context.HttpContext.RequestServices.GetRequiredService<IFeatureService>().GetMineAsync();
            return mine.Success && mine.Data!.Features.Contains(feature)
                ? await next(context)
                : Results.Problem(OperationMessages.FeatureNotEnabled, statusCode: StatusCodes.Status403Forbidden);
        });
        return group;
    }
}
