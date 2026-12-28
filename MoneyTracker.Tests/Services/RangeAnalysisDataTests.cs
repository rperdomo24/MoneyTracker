using System.Text.Json;
using FluentAssertions;
using MoneyTracker.Application.Common.Reports;
using MoneyTracker.Application.DTOs.Reports;

namespace MoneyTracker.Tests.Services
{
    public class RangeAnalysisDataTests
    {
        private static readonly DateOnly Today = new(2026, 12, 28);

        private static DateRangeReportDto Report(params ReportTransactionDto[] movements) =>
            new() { From = new(2026, 10, 1), To = new(2026, 12, 28), Transactions = [.. movements] };

        private static ReportTransactionDto Move(int month, decimal amount, bool expense = true) => new()
        {
            Date = new DateTime(2026, month, 5), Amount = expense ? -amount : amount, IsExpense = expense, CategoryName = "Comida",
            Name = "Pago a Juan Pérez", Description = "nota privada", AccountName = "CUENTA - BAC - 1048", CardName = "Visa 9999",
            BankName = "BankX", Merchant = expense ? "Super 7503-1234 a@b.com" : "Maria Lopez"
        };

        [Fact]
        public void Payload_SendsNoTitlesNotesAccountsNumbersOrIncomeNames()
        {
            var json = JsonSerializer.Serialize(RangeAnalysisData.Payload(Report(Move(10, 20), Move(10, 900, expense: false)), Today));

            json.Should().Contain("Super").And.Contain("Comida");
            json.Should().NotContainAny("Juan", "privada", "1048", "9999", "BankX", "7503", "a@b.com", "Maria");
        }

        [Fact]
        public void Tables_AverageOverCompleteMonthsOnly()
        {
            var tables = RangeAnalysisData.Tables(Report(Move(10, 100), Move(11, 50), Move(12, 70), Move(10, 900, expense: false)), Today);

            tables.Should().Contain("| octubre 2026 | $900.00 | $100.00 | $800.00 |");
            tables.Should().Contain("| diciembre 2026 (parcial) | $0.00 | $70.00 | −$70.00 |");
            tables.Should().Contain("| Comida | $220.00 | $75.00 |");
        }

        [Fact]
        public void Header_WarnsWhenTooShortOrTooLong()
        {
            var many = Enumerable.Range(0, RangeAnalysisData.MaxMovements + 1).Select(_ => Move(10, 1)).ToArray();

            RangeAnalysisData.Header(Report(many), Today).Should().Contain("2 meses completos").And.Contain("preliminar").And.Contain("más recientes");
        }
    }
}
