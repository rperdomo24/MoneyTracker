using MoneyTracker.Application.Common;
using MoneyTracker.Application.Common.Reports;
using MoneyTracker.Application.DTOs.Loans;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Infrastructure.Pdf;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace MoneyTracker.Infrastructure.Services;

/// <summary>Loan statement PDF (A5), design/pdfs/README.md: one contact, one card per loan.</summary>
public class LoanPrintService(ITimeZoneService timeZone) : ILoanPrintService
{
    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<LoanDto> loans) => GenerateReportAsync(loans, null);

    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<LoanDto> loans, string? preparedBy)
    {
        if (loans.Count == 0) return Task.FromResult(OperationResult<byte[]>.Fail("No hay préstamos para el estado de cuenta."));
        var now = timeZone.GetLocalTimeInConfiguredTimeZone();
        return Task.FromResult(OperationResult<byte[]>.Ok(Render(LoanStatement.Build(loans, now), now, preparedBy)));
    }

    private static byte[] Render(LoanStatement s, DateTime now, string? preparedBy)
    {
        PdfTheme.Init();
        return Document.Create(doc => doc.Page(page =>
        {
            page.Size(PageSizes.A5);
            page.MarginTop(12, Unit.Millimetre);
            page.MarginHorizontal(10, Unit.Millimetre);
            page.MarginBottom(14, Unit.Millimetre);
            page.DefaultTextStyle(x => x.FontFamily(PdfTheme.Font).FontSize(8.5f).FontColor(PdfTheme.Ink));

            page.Content().Column(col =>
            {
                col.Item().Background(PdfTheme.Brand).Padding(12).Column(h =>
                {
                    h.Item().Text("● MoneyTracker").FontSize(10).ExtraBold().FontColor(Colors.White);
                    h.Item().PaddingTop(6).Text($"Estado de cuenta · {s.Contact}").FontSize(16).Bold().FontColor(Colors.White);
                    h.Item().Text(string.IsNullOrWhiteSpace(preparedBy) ? $"Preparado el {SpanishDateFormatter.FormatDate(now)}" : $"Preparado por {preparedBy.Trim()} · {SpanishDateFormatter.FormatDate(now)}").FontSize(8.5f).FontColor(Colors.White);
                    h.Item().PaddingTop(8).Row(r =>
                    {
                        Sum(r, "Total prestado", s.TotalLent);
                        Sum(r, "Pagado", s.TotalPaid);
                        Sum(r, "Pendiente", s.TotalPending, last: true);
                    });
                });

                foreach (var loan in s.Loans)
                    col.Item().PaddingTop(10).Element(c => Loan(c, loan));

                col.Item().PaddingTop(8).AlignCenter().Text("Montos en dólares (USD). Documento informativo generado con MoneyTracker.")
                    .FontSize(7.5f).FontColor(PdfTheme.Secondary);
            });

            PdfTheme.Footer(page);
        })).GeneratePdf();
    }

    private static void Sum(RowDescriptor r, string label, decimal value, bool last = false) =>
        r.RelativeItem().PaddingRight(last ? 0 : 6).Background("#3A55C0").Padding(6).Column(c =>
        {
            c.Item().Text(label).FontSize(7.5f).FontColor(Colors.White);
            c.Item().Text(ReportFormat.Money(value)).FontSize(12).Bold().FontColor(Colors.White);
        });

    private static void Loan(IContainer c, StatementLoan l) =>
        c.Border(1).BorderColor(PdfTheme.Line).Padding(11).Column(col =>
        {
            col.Item().Row(r =>
            {
                r.RelativeItem().Column(t =>
                {
                    t.Item().Text(l.Title).FontSize(12).ExtraBold();
                    t.Item().Text(l.Subtitle).FontSize(8).FontColor(PdfTheme.Secondary);
                });
                var (bg, fg) = l.Badge switch
                {
                    LoanBadge.Overdue => (Color.FromHex("#FBE6E6"), PdfTheme.Negative),
                    LoanBadge.Paid => (Color.FromHex("#E3F3EC"), PdfTheme.Positive),
                    LoanBadge.Forgiven => (PdfTheme.Soft, PdfTheme.Secondary),
                    _ => (Color.FromHex("#E7EEFC"), PdfTheme.Accent)
                };
                r.AutoItem().Element(x => PdfTheme.Pill(x, LoanStatement.BadgeLabel(l.Badge), bg, fg));
            });

            col.Item().PaddingVertical(8).Row(r =>
            {
                Figure(r, "Prestado", ReportFormat.Money(l.Principal));
                Figure(r, "Interés", l.Interest);
                Figure(r, "Total a pagar", ReportFormat.Money(l.TotalOwed));
            });

            var done = Math.Max((float)l.ProgressFraction, 0.0001f);
            col.Item().Height(6).Row(r =>
            {
                r.RelativeItem(done).Background(PdfTheme.Positive);
                r.RelativeItem(Math.Max(1 - done, 0.0001f)).Background(PdfTheme.Soft);
            });
            col.Item().PaddingTop(4).Row(r =>
            {
                r.RelativeItem().Text(t =>
                {
                    t.Span(ReportFormat.Money(l.Paid)).Bold().FontColor(PdfTheme.Ink);
                    t.Span($" pagado · {ReportFormat.Percent(l.ProgressFraction)}").FontColor(PdfTheme.Secondary);
                });
                r.AutoItem().Text(t =>
                {
                    t.Span("Pendiente ").FontColor(PdfTheme.Secondary);
                    t.Span(ReportFormat.Money(l.Pending)).Bold();
                });
            });

            if (l.Next is { } n)
                col.Item().PaddingTop(8).Background(PdfTheme.WarningBg).Padding(7).Column(x =>
                {
                    x.Item().Text("Próxima cuota").FontSize(7.5f).Bold().FontColor(PdfTheme.Warning);
                    x.Item().Text(t =>
                    {
                        t.Span(ReportFormat.Money(n.Pending)).FontSize(13).Bold();
                        t.Span($"  Cuota {n.Number} · {(n.Late ? "vencía" : "vence")} el {SpanishDateFormatter.FormatShort(n.DueDate)}"
                            + (n.PaidSoFar > 0 ? $" (abono parcial de {ReportFormat.Money(n.PaidSoFar)})" : string.Empty))
                            .FontSize(8).FontColor(PdfTheme.Warning);
                    });
                });

            if (l.Installments.Count > 0)
            {
                col.Item().PaddingTop(10).Text("Plan de cuotas").FontSize(9).ExtraBold();
                col.Item().PaddingTop(3).Table(t =>
                {
                    t.ColumnsDefinition(cd => { cd.ConstantColumn(18); cd.RelativeColumn(2); cd.RelativeColumn(1.5f); cd.RelativeColumn(1.5f); cd.RelativeColumn(1.5f); cd.RelativeColumn(1.6f); });
                    t.Header(h =>
                    {
                        Head(h.Cell(), "#"); Head(h.Cell(), "Vence");
                        Head(h.Cell().AlignRight(), "Cuota"); Head(h.Cell().AlignRight(), "Pagado");
                        Head(h.Cell().AlignRight(), "Pendiente"); Head(h.Cell().AlignRight(), "Estado");
                    });
                    foreach (var i in l.Installments)
                    {
                        IContainer Cell() => t.Cell().ShowEntire().BorderBottom(1).BorderColor(PdfTheme.Line).PaddingVertical(4).PaddingHorizontal(3);
                        Cell().Text(i.Number.ToString());
                        Cell().Text(SpanishDateFormatter.FormatShort(i.DueDate));
                        Cell().AlignRight().Text(ReportFormat.Money(i.Expected));
                        Cell().AlignRight().Text(ReportFormat.Money(i.Paid));
                        Cell().AlignRight().Text(ReportFormat.Money(i.Pending));
                        var (bg, fg) = i.Badge switch
                        {
                            InstallmentBadge.Paid => (Color.FromHex("#E3F3EC"), PdfTheme.Positive),
                            InstallmentBadge.Partial => (PdfTheme.WarningBg, PdfTheme.Warning),
                            InstallmentBadge.Overdue => (Color.FromHex("#FBE6E6"), PdfTheme.Negative),
                            _ => (PdfTheme.Soft, PdfTheme.Secondary)
                        };
                        Cell().AlignRight().Element(x => x.AlignRight().Element(y => PdfTheme.Pill(y, LoanStatement.BadgeLabel(i.Badge), bg, fg, 7)));
                    }
                });
            }

            col.Item().PaddingTop(10).Text("Pagos recibidos").FontSize(9).ExtraBold();
            if (l.Payments.Count == 0)
                col.Item().PaddingTop(3).Text("Aún no hay pagos registrados.").FontColor(PdfTheme.Secondary);
            else
                col.Item().PaddingTop(3).Table(t =>
                {
                    t.ColumnsDefinition(cd => { cd.RelativeColumn(2); cd.RelativeColumn(4); cd.RelativeColumn(2); });
                    t.Header(h => { Head(h.Cell(), "Fecha"); Head(h.Cell(), "Nota"); Head(h.Cell().AlignRight(), "Monto"); });
                    foreach (var p in l.Payments)
                    {
                        IContainer Cell() => t.Cell().ShowEntire().BorderBottom(1).BorderColor(PdfTheme.Line).PaddingVertical(4).PaddingHorizontal(3);
                        Cell().Text(SpanishDateFormatter.FormatShort(p.Date));
                        Cell().Text(p.Note ?? string.Empty).FontColor(PdfTheme.Secondary);
                        Cell().AlignRight().Text(ReportFormat.Signed(p.Amount)).Bold().FontColor(PdfTheme.Positive);
                    }
                    t.Cell().ColumnSpan(2).PaddingTop(6).PaddingHorizontal(3).Text("Total pagado").Bold();
                    t.Cell().PaddingTop(6).PaddingHorizontal(3).AlignRight().Text(ReportFormat.Money(l.Paid)).Bold();
                });
        });

    private static void Figure(RowDescriptor r, string label, string value) =>
        r.RelativeItem().Column(c =>
        {
            c.Item().Text(label).FontSize(7.5f).FontColor(PdfTheme.Secondary);
            c.Item().Text(value).FontSize(11).Bold();
        });

    private static void Head(IContainer c, string text) =>
        c.BorderBottom(1).BorderColor(PdfTheme.Line).PaddingVertical(4).PaddingHorizontal(3)
            .Text(text).FontSize(7.5f).Bold().FontColor(PdfTheme.Secondary);
}
