using MoneyTracker.Application.DTOs.Reports;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.UI.Services.Filters.Interface;

namespace MoneyTracker.UI.Services.Filters
{
    public class MonthlyReportStateService(IReportPreferenceService preferences) : IMonthlyReportStateService
    {
        public Task<MonthlyReportStateDto?> GetAsync() => preferences.GetMonthlyAsync();

        public Task SaveAsync(MonthlyReportStateDto state) => preferences.SaveMonthlyAsync(state);

        public Task ClearAsync() => Task.CompletedTask;
    }
}
