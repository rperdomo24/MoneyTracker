namespace MoneyTracker.Api.Endpoints;

public record CopyBudgetRequest(int FromYear, int FromMonth, int ToYear, int ToMonth);

public static class BudgetEndpoints
{
    public static IEndpointRouteBuilder MapBudgetEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/budgets").RequireAuthorization().WithTags("Budgets");

        g.MapGet("/monthly", async (int year, int month, int? halfMonth, IBudgetService s) =>
            (await s.GetMonthlyWithUsageAsync(year, month, halfMonth ?? 0)).ToHttp());
        g.MapGet("/{id:int}", async (int id, IBudgetService s) => (await s.GetByIdAsync(id)).ToHttp());
        g.MapGet("/proposal", async (IBudgetProposalService s) => (await s.GetAsync()).ToHttp());
        g.MapPut("/", async (BudgetDto dto, IBudgetService s) => (await s.CreateOrUpdateAsync(dto)).ToHttp());
        g.MapDelete("/{id:int}", async (int id, IBudgetService s) => (await s.DeleteAsync(id)).ToHttp());
        g.MapPost("/copy-month", async (CopyBudgetRequest r, IBudgetService s) =>
            (await s.CopyMonthAsync(r.FromYear, r.FromMonth, r.ToYear, r.ToMonth)).ToHttp());
        return app;
    }
}
