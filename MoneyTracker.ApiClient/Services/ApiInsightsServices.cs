using MoneyTracker.Application.Common;
using static MoneyTracker.ApiClient.ApiHttpClient;

namespace MoneyTracker.ApiClient.Services;

public class ApiDashboardService(ApiHttpClient api) : IDashboardService
{
    public Task<OperationResult<DashboardWidgetsDto>> GetOverviewWidgetsAsync(DashboardFilterDto? filter = null, int recentTransactionsCount = 10) =>
        api.SendAsync<DashboardWidgetsDto>(HttpMethod.Post, Url("dashboard/widgets", ("recent", recentTransactionsCount)), filter);
    public Task<OperationResult<DashboardBudgetSummaryDto>> GetBudgetSummaryAsync(DashboardFilterDto? filter = null) =>
        api.SendAsync<DashboardBudgetSummaryDto>(HttpMethod.Post, "dashboard/budget-summary", filter);
    public Task<OperationResult<List<DashboardSpendingTrendDto>>> GetSpendingTrendAsync(DashboardFilterDto filter) =>
        api.SendAsync<List<DashboardSpendingTrendDto>>(HttpMethod.Post, "dashboard/spending-trend", filter);
    public Task<OperationResult<CashFlowDto>> GetCashFlowAsync(DashboardFilterDto filter) =>
        api.SendAsync<CashFlowDto>(HttpMethod.Post, "dashboard/cash-flow", filter);
    public Task<OperationResult<List<CategoryBreakdownDto>>> GetCategoryBreakdownAsync(DashboardFilterDto filter) =>
        api.SendAsync<List<CategoryBreakdownDto>>(HttpMethod.Post, "dashboard/category-breakdown", filter);
    public Task<OperationResult<List<RecentTransactionDto>>> GetRecentTransactionsAsync(DashboardFilterDto filter, int count = 10) =>
        api.SendAsync<List<RecentTransactionDto>>(HttpMethod.Post, Url("dashboard/recent-transactions", ("count", count)), filter);
    public Task<OperationResult<DashboardSummaryDto>> GetSummaryAsync() => api.GetAsync<DashboardSummaryDto>("dashboard/summary");
    public Task<OperationResult<CashFlowDto>> GetCashFlowAsync(TimePeriodFilter period = TimePeriodFilter.ThisMonth) =>
        api.GetAsync<CashFlowDto>(Url("dashboard/cash-flow", ("period", period)));
    public Task<OperationResult<List<FinancialAlertDto>>> GetAlertsAsync() => api.GetAsync<List<FinancialAlertDto>>("dashboard/alerts");
    public Task<OperationResult<List<BalanceTrendDto>>> GetBalanceTrendAsync(int months = 6) =>
        api.GetAsync<List<BalanceTrendDto>>(Url("dashboard/balance-trend", ("months", months)));
    public Task<OperationResult<List<BalanceTrendDto>>> GetBalanceTrendAsync(DashboardFilterDto filter) =>
        api.SendAsync<List<BalanceTrendDto>>(HttpMethod.Post, "dashboard/balance-trend", filter);
    public Task<OperationResult<List<CategoryBreakdownDto>>> GetCategoryBreakdownAsync(TimePeriodFilter period = TimePeriodFilter.ThisMonth) =>
        api.GetAsync<List<CategoryBreakdownDto>>(Url("dashboard/category-breakdown", ("period", period)));
    public Task<OperationResult<List<AccountActivityDto>>> GetAccountActivityAsync() => api.GetAsync<List<AccountActivityDto>>("dashboard/account-activity");
    public Task<OperationResult<List<MonthlyComparisonDto>>> GetMonthlyComparisonAsync() => api.GetAsync<List<MonthlyComparisonDto>>("dashboard/monthly-comparison");
    public Task<OperationResult<List<RecentTransactionDto>>> GetRecentTransactionsAsync(int count = 10) =>
        api.GetAsync<List<RecentTransactionDto>>(Url("dashboard/recent-transactions", ("count", count)));
}

public class ApiReportService(ApiHttpClient api) : IReportService
{
    public Task<OperationResult<MonthlyReportDto>> GetMonthlyReportAsync(MonthlyReportFilterDto filter) =>
        api.SendAsync<MonthlyReportDto>(HttpMethod.Post, "reports/monthly", filter);
    public Task<OperationResult<DateRangeReportDto>> GetRangeReportAsync(DateRangeReportFilterDto filter) =>
        api.SendAsync<DateRangeReportDto>(HttpMethod.Post, "reports/range", filter);
    public Task<OperationResult<string>> GetAiAnalysisAsync(MonthlyReportDto report, bool forceRefresh = false) =>
        api.SendAsync<string>(HttpMethod.Post, "reports/monthly/ai-analysis", new { report, forceRefresh });
    public Task<OperationResult<string>> GetCachedAiAnalysisAsync(int year, int month) =>
        api.GetAsync<string>(Url("reports/monthly/ai-analysis", ("year", year), ("month", month)));
    public Task<OperationResult<string>> GetRangeAiAnalysisAsync(DateRangeReportDto report, bool forceRefresh = false) =>
        api.SendAsync<string>(HttpMethod.Post, "reports/range/ai-analysis", new { report, forceRefresh });
    public Task<OperationResult<string>> GetCachedRangeAiAnalysisAsync(DateOnly from, DateOnly to) =>
        api.GetAsync<string>(Url("reports/range/ai-analysis", ("from", from), ("to", to)));
}

public class ApiGlobalSearchService(ApiHttpClient api) : IGlobalSearchService
{
    public Task<OperationResult<GlobalSearchResultDto>> SearchAsync(string query) =>
        api.GetAsync<GlobalSearchResultDto>(Url("search", ("q", query)));
}

public class ApiNotificationService(ApiHttpClient api) : INotificationService
{
    public Task<OperationResult<List<NotificationDto>>> GetRecentAsync(int count = 20) =>
        api.GetAsync<List<NotificationDto>>(Url("notifications", ("count", count)));
    public Task<OperationResult<List<NotificationDto>>> GetUnreadCreditAlertsAsync() => api.GetAsync<List<NotificationDto>>("notifications/credit-alerts");
    public Task<OperationResult<int>> GetUnreadCountAsync() => api.GetAsync<int>("notifications/unread-count");
    public Task<OperationResult> MarkReadAsync(int id) => api.SendAsync(HttpMethod.Post, $"notifications/{id}/read");
    public Task<OperationResult> MarkAllReadAsync() => api.SendAsync(HttpMethod.Post, "notifications/read-all");
    public Task<OperationResult> DismissAsync(int id) => api.SendAsync(HttpMethod.Delete, $"notifications/{id}");
    public Task<OperationResult> DismissReadAsync() => api.SendAsync(HttpMethod.Delete, "notifications/read");
}
