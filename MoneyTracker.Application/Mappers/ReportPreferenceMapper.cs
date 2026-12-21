using System.Text.Json;
using MoneyTracker.Application.DTOs.Reports;
using MoneyTracker.Domain.Entities;

namespace MoneyTracker.Application.Mappers
{
    public static class ReportPreferenceMapper
    {
        public static MonthlyReportStateDto MapToDto(this UserReportPreference entity) => new()
        {
            Year = entity.Year,
            Month = entity.Month,
            SelectedCategories = JsonSerializer.Deserialize<List<string>>(entity.CategoriesJson) ?? new(),
            ActiveCardFilter = entity.ActiveCardFilter
        };

        public static UserReportPreference MapToEntity(this MonthlyReportStateDto dto) => new()
        {
            Year = dto.Year,
            Month = dto.Month,
            CategoriesJson = JsonSerializer.Serialize(dto.SelectedCategories),
            ActiveCardFilter = dto.ActiveCardFilter
        };
    }
}
