using MoneyTracker.Application.DTOs.Reports;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Mappers;
using MoneyTracker.Domain.Interfaces;

namespace MoneyTracker.Application.Services
{
    public class ReportPreferenceService(IUserReportPreferenceRepository repository) : IReportPreferenceService
    {
        public async Task<MonthlyReportStateDto?> GetMonthlyAsync() => (await repository.GetAsync())?.MapToDto();

        public Task SaveMonthlyAsync(MonthlyReportStateDto state) => repository.SaveAsync(state.MapToEntity());
    }
}
