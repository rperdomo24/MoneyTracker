using MoneyTracker.Application.DTOs.Reports;

namespace MoneyTracker.Application.Interfaces
{
    public interface IReportPreferenceService
    {
        Task<MonthlyReportStateDto?> GetMonthlyAsync();
        Task SaveMonthlyAsync(MonthlyReportStateDto state);
    }
}
