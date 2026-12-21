namespace MoneyTracker.Api.Endpoints;

public static class DashboardEndpoints
{
    public static IEndpointRouteBuilder MapDashboardEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/dashboard").RequireAuthorization().WithTags("Dashboard");

        // Filtered widgets take the filter as a body (it carries account id lists).
        g.MapPost("/widgets", async (DashboardFilterDto? filter, int? recent, IDashboardService s) => (await s.GetOverviewWidgetsAsync(filter, recent ?? 10)).ToHttp());
        g.MapPost("/budget-summary", async (DashboardFilterDto? filter, IDashboardService s) => (await s.GetBudgetSummaryAsync(filter)).ToHttp());
        g.MapPost("/spending-trend", async (DashboardFilterDto filter, IDashboardService s) => (await s.GetSpendingTrendAsync(filter)).ToHttp());
        g.MapPost("/cash-flow", async (DashboardFilterDto filter, IDashboardService s) => (await s.GetCashFlowAsync(filter)).ToHttp());
        g.MapPost("/category-breakdown", async (DashboardFilterDto filter, IDashboardService s) => (await s.GetCategoryBreakdownAsync(filter)).ToHttp());
        g.MapPost("/recent-transactions", async (DashboardFilterDto filter, int? count, IDashboardService s) => (await s.GetRecentTransactionsAsync(filter, count ?? 10)).ToHttp());
        g.MapPost("/balance-trend", async (DashboardFilterDto filter, IDashboardService s) => (await s.GetBalanceTrendAsync(filter)).ToHttp());

        g.MapGet("/cash-flow", async (TimePeriodFilter? period, IDashboardService s) => (await s.GetCashFlowAsync(period ?? TimePeriodFilter.ThisMonth)).ToHttp());
        g.MapGet("/category-breakdown", async (TimePeriodFilter? period, IDashboardService s) => (await s.GetCategoryBreakdownAsync(period ?? TimePeriodFilter.ThisMonth)).ToHttp());
        g.MapGet("/balance-trend", async (int? months, IDashboardService s) => (await s.GetBalanceTrendAsync(months ?? 6)).ToHttp());
        g.MapGet("/recent-transactions", async (int? count, IDashboardService s) => (await s.GetRecentTransactionsAsync(count ?? 10)).ToHttp());
        g.MapGet("/summary", async (IDashboardService s) => (await s.GetSummaryAsync()).ToHttp());
        g.MapGet("/alerts", async (IDashboardService s) => (await s.GetAlertsAsync()).ToHttp());
        g.MapGet("/account-activity", async (IDashboardService s) => (await s.GetAccountActivityAsync()).ToHttp());
        g.MapGet("/monthly-comparison", async (IDashboardService s) => (await s.GetMonthlyComparisonAsync()).ToHttp());
        return app;
    }
}
