namespace MoneyTracker.Api.Endpoints;

public record HiddenRequest(bool IsHidden);
public record CategoryMergeRequest(int TargetId, List<int> TransactionIdsToMove, bool IsFullMerge);

public static class CategoryEndpoints
{
    public static IEndpointRouteBuilder MapCategoryEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/categories").RequireAuthorization().WithTags("Categories");

        g.MapGet("/", async (bool? includeSystem, ICategoryService s) =>
            (await s.GetAllWithChildAsync(includeSystem ?? true)).ToHttp()).Produces<List<CategoryDto>>();
        g.MapGet("/usage", async (int? days, ICategoryService s) => (await s.GetUsageAsync(days ?? 90)).ToHttp()).Produces<Dictionary<int, int>>();
        g.MapGet("/flat", async (ICategoryService s) => (await s.GetAllAsync()).ToHttp()).Produces<List<CategoryDto>>();
        g.MapGet("/{id:int}", async (int id, ICategoryService s) => (await s.GetByIdAsync(id)).ToHttp()).Produces<CategoryDto>();
        g.MapPost("/", async (CategoryDto dto, ICategoryService s) => (await s.CreateAsync(dto)).ToHttp());
        g.MapPut("/{id:int}", async (int id, CategoryDto dto, ICategoryService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        });
        g.MapPut("/{id:int}/hidden", async (int id, HiddenRequest r, ICategoryService s) => (await s.SetHiddenAsync(id, r.IsHidden)).ToHttp());
        g.MapDelete("/{id:int}", async (int id, ICategoryService s) => (await s.DeleteAsync(id)).ToHttp());
        g.MapGet("/{id:int}/merge-preview", async (int id, int targetId, ICategoryService s) => (await s.GetMergePreviewAsync(id, targetId)).ToHttp()).Produces<CategoryMergePreviewDto>();
        g.MapPost("/{id:int}/merge", async (int id, CategoryMergeRequest r, ICategoryService s) =>
            (await s.MergeAsync(id, r.TargetId, r.TransactionIdsToMove, r.IsFullMerge)).ToHttp());
        return app;
    }
}
