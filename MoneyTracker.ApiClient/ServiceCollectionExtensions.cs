using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using MoneyTracker.ApiClient.Services;
using MoneyTracker.Application.Interfaces;

namespace MoneyTracker.ApiClient;

public static class ServiceCollectionExtensions
{
    // Registers the HTTP-backed implementations of the data services. Requires ICurrentUserService, ITenantContext and ITokenService.
    public static IServiceCollection AddMoneyTrackerApiClient(this IServiceCollection services, IConfiguration config)
    {
        var settings = config.GetSection("ApiClient").Get<ApiClientSettings>() ?? new ApiClientSettings();

        services.AddHttpClient<ApiHttpClient>(http =>
        {
            http.BaseAddress = new Uri(settings.BaseUrl.TrimEnd('/') + "/api/v1/");
            http.Timeout = TimeSpan.FromSeconds(settings.TimeoutSeconds);
        });

        services.AddScoped<IAccountService, ApiAccountService>();
        services.AddScoped<ICategoryService, ApiCategoryService>();
        services.AddScoped<IMerchantService, ApiMerchantService>();
        services.AddScoped<ITransactionService, ApiTransactionService>();
        services.AddScoped<ITransactionAttachmentService, ApiTransactionAttachmentService>();
        services.AddScoped<ITransactionRuleService, ApiTransactionRuleService>();
        services.AddScoped<IBudgetService, ApiBudgetService>();
        services.AddScoped<IRecurringTransactionService, ApiRecurringTransactionService>();
        services.AddScoped<ICalendarService, ApiCalendarService>();
        services.AddScoped<ICalendarReminderService, ApiCalendarReminderService>();
        services.AddScoped<ISavingsGoalService, ApiSavingsGoalService>();
        services.AddScoped<ILoanService, ApiLoanService>();
        services.AddScoped<ICardBenefitService, ApiCardBenefitService>();
        services.AddScoped<IDashboardService, ApiDashboardService>();
        services.AddScoped<IReportService, ApiReportService>();
        services.AddScoped<IGlobalSearchService, ApiGlobalSearchService>();
        services.AddScoped<INotificationService, ApiNotificationService>();
        return services;
    }
}
