using FluentAssertions;
using Moq;
using MoneyTracker.Application.DTOs.Reports;
using MoneyTracker.Application.Services;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Interfaces;

namespace MoneyTracker.Tests.Services
{
    public class ReportPreferenceServiceTests
    {
        private readonly Mock<IUserReportPreferenceRepository> _repo = new();

        [Fact]
        public async Task GetMonthlyAsync_MapsStoredPreference()
        {
            _repo.Setup(r => r.GetAsync()).ReturnsAsync(new UserReportPreference { Year = 2026, Month = 3, CategoriesJson = "[\"Food\",\"Rent\"]", ActiveCardFilter = "Visa" });

            var state = await new ReportPreferenceService(_repo.Object).GetMonthlyAsync();

            state.Should().NotBeNull();
            state!.Year.Should().Be(2026);
            state.SelectedCategories.Should().Equal("Food", "Rent");
            state.ActiveCardFilter.Should().Be("Visa");
        }

        [Fact]
        public async Task GetMonthlyAsync_ReturnsNullWhenNothingSaved()
        {
            _repo.Setup(r => r.GetAsync()).ReturnsAsync((UserReportPreference?)null);

            (await new ReportPreferenceService(_repo.Object).GetMonthlyAsync()).Should().BeNull();
        }

        [Fact]
        public async Task SaveMonthlyAsync_SerializesCategories()
        {
            UserReportPreference? saved = null;
            _repo.Setup(r => r.SaveAsync(It.IsAny<UserReportPreference>())).Callback<UserReportPreference>(p => saved = p).Returns(Task.CompletedTask);

            await new ReportPreferenceService(_repo.Object).SaveMonthlyAsync(new MonthlyReportStateDto { Year = 2026, Month = 4, SelectedCategories = ["Food"] });

            saved!.CategoriesJson.Should().Be("[\"Food\"]");
            saved.Month.Should().Be(4);
        }
    }
}
