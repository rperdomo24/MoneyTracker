using MoneyTracker.Application.Common;
using MoneyTracker.Application.Common.Reports;
using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Infrastructure.Pdf;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace MoneyTracker.Infrastructure.Services;

/// <summary>Movements PDF (A4), design/pdfs/README.md. Dates in the DTOs are already local; "now" comes from ITimeZoneService.</summary>
public class TransactionPrintService(ITimeZoneService timeZone) : ITransactionPrintService
{
    public const int MaxRows = 5000;

    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<TransactionDto> transactions, string title)
        => GenerateReportAsync(transactions, new PdfContext(title));

    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<TransactionDto> transactions, PdfContext context)
    {
        if (transactions.Count > MaxRows)
            return Task.FromResult(OperationResult<byte[]>.Fail($"El reporte admite hasta {MaxRows} movimientos."));
        return Task.FromResult(OperationResult<byte[]>.Ok(Render(TransactionReport.Build(transactions), context with { Title = string.IsNullOrWhiteSpace(context.Title) ? "Movimientos" : context.Title.Trim() })));
    }

    private byte[] Render(TransactionReport report, PdfContext ctx)
    {
        PdfTheme.Init();
        var now = timeZone.GetLocalTimeInConfiguredTimeZone();
        var period = report.From is { } f && report.To is { } t ? $"{SpanishDateFormatter.FormatPeriod(f, t)} · " : string.Empty;
        var count = report.Count == 1 ? "1 movimiento" : $"{report.Count} movimientos";

        return Document.Create(doc => doc.Page(page =>
        {
            page.Size(PageSizes.A4);
            page.MarginTop(16, Unit.Millimetre);
            page.MarginHorizontal(14, Unit.Millimetre);
            page.MarginBottom(18, Unit.Millimetre);
            page.DefaultTextStyle(x => x.FontFamily(PdfTheme.Font).FontSize(8).FontColor(PdfTheme.Ink));

            page.Content().Column(col =>
            {
                col.Item().PaddingBottom(10).BorderBottom(2).BorderColor(PdfTheme.Brand).Row(r =>
                {
                    r.RelativeItem().Column(h =>
                    {
                        h.Item().Text("● MoneyTracker").FontSize(10).ExtraBold().FontColor(PdfTheme.Brand);
                        h.Item().PaddingTop(4).Text(ctx.Title).FontSize(22).Bold();
                        h.Item().Text(period + count).FontSize(10).FontColor(PdfTheme.Secondary);
                        if (ctx.Filters is { Count: > 0 })
                            h.Item().PaddingTop(5).Text(string.Join("   |   ", ctx.Filters)).FontSize(8).SemiBold().FontColor(PdfTheme.Secondary);
                    });
                    r.ConstantItem(170).AlignRight().Column(m =>
                    {
                        if (!string.IsNullOrWhiteSpace(ctx.UserName))
                            m.Item().AlignRight().Text(ctx.UserName).FontSize(8).SemiBold().FontColor(PdfTheme.Secondary);
                        m.Item().AlignRight().Text($"Generado el {SpanishDateFormatter.FormatDate(now)}").FontSize(8).FontColor(PdfTheme.Secondary);
                        m.Item().AlignRight().Text($"a las {SpanishDateFormatter.FormatTime(now)} (hora de El Salvador)").FontSize(8).FontColor(PdfTheme.Secondary);
                    });
                });

                col.Item().PaddingTop(12).Row(r =>
                {
                    Kpi(r, "Ingresos", ReportFormat.Signed(report.Income), PdfTheme.Positive);
                    Kpi(r, "Gastos", report.Expense == 0 ? ReportFormat.Money(0) : ReportFormat.Signed(-report.Expense), PdfTheme.Ink);
                    Kpi(r, "Neto", ReportFormat.Signed(report.Net), report.Net < 0 ? PdfTheme.Negative : PdfTheme.Positive);
                    Kpi(r, "Ahorro", ReportFormat.Percent(report.SavingsFraction), PdfTheme.Ink, last: true);
                });

                if (report.Categories.Count > 0)
                    col.Item().PaddingTop(12).Element(c => Categories(c, report));

                col.Item().PaddingTop(12).Text("Detalle").FontSize(10).ExtraBold();
                col.Item().PaddingTop(4).Element(c => Detail(c, report));

                col.Item().PaddingTop(10).AlignRight().Width(230).Column(tot =>
                {
                    TotalLine(tot, "Ingresos", ReportFormat.Signed(report.Income), PdfTheme.Positive);
                    TotalLine(tot, "Gastos", report.Expense == 0 ? ReportFormat.Money(0) : ReportFormat.Signed(-report.Expense), PdfTheme.Ink);
                    tot.Item().PaddingTop(3).BorderTop(1.5f).BorderColor(PdfTheme.Ink).PaddingTop(4).Row(r =>
                    {
                        r.RelativeItem().Text("Neto").Bold().FontSize(11);
                        r.AutoItem().Text(ReportFormat.Signed(report.Net)).Bold().FontSize(11).FontColor(report.Net < 0 ? PdfTheme.Negative : PdfTheme.Ink);
                    });
                });

                col.Item().PaddingTop(12).Text("Las transferencias entre tus cuentas y los ajustes de saldo no suman a ingresos ni gastos.")
                    .FontSize(8).FontColor(PdfTheme.Secondary);
            });

            PdfTheme.Footer(page);
        })).GeneratePdf();
    }

    private static void Kpi(RowDescriptor r, string label, string value, Color color, bool last = false) =>
        r.RelativeItem().PaddingRight(last ? 0 : 8).Background(PdfTheme.Soft).Padding(9).Column(c =>
        {
            c.Item().Text(label).FontSize(8).SemiBold().FontColor(PdfTheme.Secondary);
            c.Item().Text(value).FontSize(15).Bold().FontColor(color);
        });

    private static void TotalLine(ColumnDescriptor tot, string label, string value, Color color) =>
        tot.Item().PaddingVertical(2).Row(r =>
        {
            r.RelativeItem().Text(label).FontColor(PdfTheme.Secondary);
            r.AutoItem().Text(value).FontColor(color);
        });

    private static void Categories(IContainer c, TransactionReport report)
    {
        var max = report.Categories.Max(x => x.Amount);
        c.Column(col =>
        {
            col.Item().PaddingBottom(5).Text("Gasto por categoría").FontSize(10).ExtraBold();
            foreach (var cat in report.Categories)
                col.Item().PaddingVertical(2).Row(r =>
                {
                    r.ConstantItem(110).Text(cat.Name).FontSize(9);
                    r.RelativeItem().AlignMiddle().Row(bar =>
                    {
                        var share = max > 0 ? (float)(cat.Amount / max) : 0;
                        bar.RelativeItem(Math.Max(share, 0.01f)).Height(7).Background(PdfTheme.Accent);
                        bar.RelativeItem(Math.Max(1 - share, 0.0001f));
                    });
                    r.ConstantItem(70).AlignRight().Text(ReportFormat.Money(cat.Amount)).FontSize(9).SemiBold();
                });
        });
    }

    private static void Detail(IContainer c, TransactionReport report) =>
        c.Table(t =>
        {
            t.ColumnsDefinition(cd =>
            {
                cd.RelativeColumn(3.2f); cd.RelativeColumn(2); cd.RelativeColumn(2); cd.RelativeColumn(1.4f); cd.RelativeColumn(1.5f);
            });
            t.Header(h =>
            {
                foreach (var (text, right) in new[] { ("Descripción", false), ("Cuenta", false), ("Categoría", false), ("Tipo", false), ("Monto", true) })
                    h.Cell().BorderBottom(1).BorderColor(PdfTheme.Line).Padding(5)
                        .Text(text).FontSize(8).Bold().FontColor(PdfTheme.Secondary).AlignStart().Style(right ? TextStyle.Default.FontColor(PdfTheme.Secondary) : TextStyle.Default.FontColor(PdfTheme.Secondary));
            });

            foreach (var day in report.Days)
            {
                t.Cell().ColumnSpan(4).ShowEntire().Background(PdfTheme.Soft).PaddingVertical(4).PaddingHorizontal(5)
                    .Text(SpanishDateFormatter.FormatDayHeader(day.Date)).FontSize(8).Bold().FontColor(PdfTheme.Secondary);
                t.Cell().Background(PdfTheme.Soft).PaddingVertical(4).PaddingHorizontal(5).AlignRight()
                    .Text(DaySubtotal(day)).FontSize(8).Bold().FontColor(PdfTheme.Secondary);

                foreach (var row in day.Rows)
                {
                    var muted = row.Kind is ReportRowKind.Transfer or ReportRowKind.Adjustment;
                    var ink = muted ? PdfTheme.Secondary : PdfTheme.Ink;
                    IContainer Cell() => t.Cell().ShowEntire().BorderBottom(1).BorderColor(PdfTheme.Line).PaddingVertical(5).PaddingHorizontal(5);

                    Cell().Column(d =>
                    {
                        d.Item().Text(row.Title).SemiBold().FontColor(ink);
                        if (row.Detail is not null) d.Item().Text(row.Detail).FontSize(7.5f).FontColor(PdfTheme.Secondary);
                    });
                    Cell().Text(row.Account).FontColor(ink);
                    Cell().Text(row.Category).FontColor(ink);
                    Cell().Text(row.TypeLabel ?? string.Empty).FontSize(7.5f).FontColor(PdfTheme.Secondary);
                    var amount = Cell().AlignRight().Text(AmountText(row)).Bold();
                    amount.FontColor(row.Kind switch { ReportRowKind.Income => PdfTheme.Positive, ReportRowKind.Expense => PdfTheme.Ink, _ => PdfTheme.Secondary });
                    if (row.Kind == ReportRowKind.Adjustment) amount.Italic();
                }
            }
        });

    private static string AmountText(TransactionReportRow row) => row.Kind switch
    {
        ReportRowKind.Transfer => ReportFormat.Money(row.Amount) + " ⇄",
        ReportRowKind.Adjustment => "±" + ReportFormat.Money(row.Amount),
        _ => ReportFormat.Signed(row.Amount)
    };

    // Net of the day when it only spent or only earned; both figures when it did both.
    private static string DaySubtotal(TransactionReportDay d) =>
        (d.Income, d.Expense) switch
        {
            (0, 0) => string.Empty,
            (0, _) => ReportFormat.Signed(-d.Expense),
            (_, 0) => ReportFormat.Signed(d.Income),
            _ => $"{ReportFormat.Signed(-d.Expense)} {ReportFormat.Signed(d.Income)}"
        };
}
