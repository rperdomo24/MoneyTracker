using System.Text;
using MoneyTracker.Application.Common.Reports;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.DTOs.Loans;
using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Enums.Loans;
using MoneyTracker.Infrastructure.Services;
using Moq;
using Xunit;

namespace MoneyTracker.Tests.Services;

public class PrintServiceTests
{
    private static readonly DateTime Now = new(2026, 12, 22, 8, 43, 0);

    private static ITimeZoneService Clock()
    {
        var tz = new Mock<ITimeZoneService>();
        tz.Setup(t => t.GetLocalTimeInConfiguredTimeZone()).Returns(Now);
        return tz.Object;
    }

    private static TransactionDto Tx(decimal amount, string name, CategoryTypeEnum type = CategoryTypeEnum.Expense, string? code = null, string? parent = null, int day = 21) => new()
    {
        Name = name, Amount = amount, Date = new DateTime(2026, 12, day, 10, 0, 0),
        Account = new AccountDto { Name = "Visa Oro" },
        Category = new CategoryDto { Name = name + " cat", Type = type, SystemCategoryCode = code, Parent = parent is null ? null : new CategoryDto { Name = parent } }
    };

    private static List<TransactionDto> Sample() =>
    [
        Tx(-24.15m, "Pollo Campero"),
        Tx(-10m, "Netflix"),
        Tx(1200m, "Salario", CategoryTypeEnum.Income, day: 15),
        Tx(-620m, "Pago de tarjeta", CategoryTypeEnum.Transfer, SystemCategoryCodes.CreditPayment),
        Tx(12m, "Ajuste de saldo", CategoryTypeEnum.Income, SystemCategoryCodes.BalanceAdjustmentIncome)
    ];

    [Fact]
    public void Report_totals_ignore_transfers_and_adjustments()
    {
        var r = TransactionReport.Build(Sample());
        Assert.Equal(1200m, r.Income);
        Assert.Equal(34.15m, r.Expense);
        Assert.Equal(1165.85m, r.Net);
        Assert.Equal(5, r.Count);
        Assert.Equal(new DateTime(2026, 12, 15), r.From);
    }

    [Fact]
    public void Report_savings_never_negative_and_categories_use_parent()
    {
        var r = TransactionReport.Build([Tx(-50m, "A", parent: "Comida"), Tx(-30m, "B", parent: "Comida"), Tx(10m, "C", CategoryTypeEnum.Income)]);
        Assert.Equal(0, r.SavingsFraction);
        var top = Assert.Single(r.Categories);
        Assert.Equal(("Comida", 80m), (top.Name, top.Amount));
    }

    [Fact]
    public async Task Transactions_pdf_is_a_spanish_pdf_with_embedded_font()
    {
        var res = await new TransactionPrintService(Clock()).GenerateReportAsync(Sample(), "Movimientos");
        Assert.True(res.Success);
        var bytes = res.Data!;
        Assert.Equal("%PDF", Encoding.ASCII.GetString(bytes, 0, 4));
        Assert.Contains("PlusJakartaSans", Encoding.Latin1.GetString(bytes));
    }

    [Fact]
    public async Task Transactions_pdf_fails_over_the_row_limit()
    {
        var many = Enumerable.Range(0, TransactionPrintService.MaxRows + 1).Select(i => Tx(-1m, "x" + i)).ToList();
        var res = await new TransactionPrintService(Clock()).GenerateReportAsync(many, "t");
        Assert.False(res.Success);
    }

    [Fact]
    public async Task Transactions_pdf_accepts_an_empty_list()
    {
        var res = await new TransactionPrintService(Clock()).GenerateReportAsync([], "Movimientos");
        Assert.True(res.Success);
    }

    private static LoanDto Loan() => new()
    {
        ContactName = "Juan Pérez", Description = "Préstamo para su moto", PrincipalAmount = 300, TotalOwed = 300, TotalPaid = 120, Balance = 180,
        NumberOfInstallments = 2, PaymentFrequency = PaymentFrequency.Monthly, StartDate = new DateTime(2026, 9, 22), Status = LoanStatus.Active,
        Installments =
        [
            new() { InstallmentNumber = 1, DueDate = new DateTime(2026, 10, 22), ExpectedAmount = 150, PaidAmount = 150, IsPaid = true },
            new() { InstallmentNumber = 2, DueDate = new DateTime(2026, 12, 22), ExpectedAmount = 150, PaidAmount = 20, PendingAmount = 130, IsPartiallyPaid = true }
        ],
        Payments = [new() { Date = new DateTime(2026, 10, 22), Amount = 150, Notes = "Efectivo" }]
    };

    [Fact]
    public void Statement_sums_loans_and_finds_next_installment()
    {
        var s = LoanStatement.Build([Loan(), Loan()], Now);
        Assert.Equal(600m, s.TotalLent);
        Assert.Equal(360m, s.TotalPending);
        var l = s.Loans[0];
        Assert.Equal("Prestado el 22 sept 2026 · 2 cuotas mensuales", l.Subtitle);
        Assert.Equal(2, l.Next!.Number);
        Assert.Equal(130m, l.Next.Pending);
        Assert.Equal(InstallmentBadge.Partial, l.Installments[1].Badge);
    }

    [Fact]
    public void Statement_has_no_next_installment_when_forgiven()
    {
        var loan = Loan(); loan.Status = LoanStatus.Forgiven;
        var l = LoanStatement.Build([loan], Now).Loans[0];
        Assert.Null(l.Next);
        Assert.Equal(LoanBadge.Forgiven, l.Badge);
    }

    [Fact]
    public async Task Loans_pdf_is_generated_with_embedded_font()
    {
        var res = await new LoanPrintService(Clock()).GenerateReportAsync([Loan()]);
        Assert.True(res.Success);
        Assert.Equal("%PDF", Encoding.ASCII.GetString(res.Data!, 0, 4));
        Assert.Contains("PlusJakartaSans", Encoding.Latin1.GetString(res.Data!));
    }

    [Fact]
    public async Task Loans_pdf_fails_without_loans()
    {
        Assert.False((await new LoanPrintService(Clock()).GenerateReportAsync([])).Success);
    }

    [Fact]
    public void File_names_match_the_design()
    {
        Assert.Equal("movimientos_2026-12-01_a_2026-12-21.pdf", PdfFileNames.Transactions(new DateTime(2026, 12, 1), new DateTime(2026, 12, 21)));
        Assert.Equal("estado-de-cuenta_juan-perez_2026-12-22.pdf", PdfFileNames.LoanStatement("Juan Pérez", Now));
    }

    [Fact]
    public void Filter_chips_describe_the_filter_in_spanish()
    {
        var chips = ReportFilterChips.From(new TransactionFilterDto { AccountIds = [1, 2], Types = [CategoryTypeEnum.Expense], SearchText = " uber " });
        Assert.Equal(["Este mes", "2 cuentas", "Todas las categorías", "Gastos", "“uber”"], chips);
    }

    [Fact]
    public async Task Pdf_with_context_and_prepared_by_succeeds()
    {
        var tx = await new TransactionPrintService(Clock()).GenerateReportAsync(Sample(), new PdfContext("Movimientos seleccionados", "Roberto", ["Este mes"]));
        var loan = await new LoanPrintService(Clock()).GenerateReportAsync([Loan()], "Roberto");
        Assert.True(tx.Success);
        Assert.True(loan.Success);
    }
}
