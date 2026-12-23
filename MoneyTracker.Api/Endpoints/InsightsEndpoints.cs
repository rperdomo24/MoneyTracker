using MoneyTracker.Application.Common;
using MoneyTracker.Application.Common.Reports;
using Microsoft.AspNetCore.DataProtection;

namespace MoneyTracker.Api.Endpoints;

public record TextRequest(string Text);
public record FeedbackRequest(AiUserFeedback Feedback);
public record AiAnalysisRequest<T>(T Report, bool ForceRefresh);
public record TransactionsPdfRequest(string Title, List<TransactionDto> Transactions);
public record LoansPdfRequest(List<LoanDto> Loans);
/// <summary>Server-side movements export: the criteria of /transactions/search, or the ids the user selected.</summary>
public record TransactionsExportRequest(string? Title, TransactionFilterDto? Filter, List<int>? Ids);
public record LoanStatementRequest(string Contact);

public static class InsightsEndpoints
{
    private const int MaxPdfRows = 5000;
    private const int MaxSelectedIds = 500;

    public static IEndpointRouteBuilder MapSearchEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/search", async (string q, IGlobalSearchService s) => (await s.SearchAsync(q)).ToHttp())
            .RequireAuthorization().WithTags("Search");
        return app;
    }

    public static IEndpointRouteBuilder MapReportEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/reports").RequireAuthorization().WithTags("Reports");

        g.MapPost("/monthly", async (MonthlyReportFilterDto filter, IReportService s) => (await s.GetMonthlyReportAsync(filter)).ToHttp());
        g.MapPost("/range", async (DateRangeReportFilterDto filter, IReportService s) => (await s.GetRangeReportAsync(filter)).ToHttp());
        // Every analysis is a paid model call: closed unless the user has the feature.
        var ai = g.MapGroup("").RequireFeature(AppFeatures.AiAnalysis);
        ai.MapPost("/monthly/ai-analysis", async (AiAnalysisRequest<MonthlyReportDto> r, IReportService s) => (await s.GetAiAnalysisAsync(r.Report, r.ForceRefresh)).ToHttp()).RequireRateLimiting("costly");
        ai.MapGet("/monthly/ai-analysis", async (int year, int month, IReportService s) => (await s.GetCachedAiAnalysisAsync(year, month)).ToHttp());
        ai.MapPost("/range/ai-analysis", async (AiAnalysisRequest<DateRangeReportDto> r, IReportService s) => (await s.GetRangeAiAnalysisAsync(r.Report, r.ForceRefresh)).ToHttp()).RequireRateLimiting("costly");
        ai.MapGet("/range/ai-analysis", async (DateOnly from, DateOnly to, IReportService s) => (await s.GetCachedRangeAiAnalysisAsync(from, to)).ToHttp());

        g.MapGet("/monthly/preference", async (IReportPreferenceService s) => Results.Ok(await s.GetMonthlyAsync()));
        g.MapPut("/monthly/preference", async (MonthlyReportStateDto state, IReportPreferenceService s) =>
        {
            await s.SaveMonthlyAsync(state);
            return Results.NoContent();
        });

        // PDFs are rendered server-side (QuestPDF); the caller sends the rows it shows, capped to bound CPU/memory.
        g.MapPost("/transactions/pdf", async (TransactionsPdfRequest r, ITransactionPrintService s) =>
            r.Transactions.Count > MaxPdfRows || r.Title.Length > 200
                ? Results.Problem("Too many rows or title too long.", statusCode: StatusCodes.Status400BadRequest)
                : (await s.GenerateReportAsync(r.Transactions, r.Title)).ToPdf("transactions.pdf")).RequireRateLimiting("costly");
        g.MapPost("/loans/pdf", async (LoansPdfRequest r, ILoanPrintService s) =>
            r.Loans.Count > MaxPdfRows
                ? Results.Problem("Too many rows.", statusCode: StatusCodes.Status400BadRequest)
                : (await s.GenerateReportAsync(r.Loans)).ToPdf("loans.pdf")).RequireRateLimiting("costly");

        // The server reads the data itself (tenant filter applies) and computes the totals; the client only sends criteria.
        g.MapPost("/transactions/export", async (TransactionsExportRequest r, ITransactionService tx, IUserProfileService profile, ITransactionPrintService print) =>
        {
            if (r.Title is { Length: > 200 } || (r.Ids is null && r.Filter is null) || r.Ids is { Count: > MaxSelectedIds })
                return Results.Problem("Solicitud inválida.", statusCode: StatusCodes.Status400BadRequest);

            List<TransactionDto> rows;
            IReadOnlyList<string>? chips = null;
            if (r.Ids is { Count: > 0 })
            {
                rows = [];
                foreach (var id in r.Ids.Distinct())
                {
                    var one = await tx.GetByIdAsync(id);
                    if (one.Success && one.Data is not null) rows.Add(one.Data);
                }
            }
            else
            {
                var found = await tx.GetFilteredAsync(r.Filter ?? new TransactionFilterDto());
                if (!found.Success) return Results.Problem(found.Message, statusCode: StatusCodes.Status400BadRequest);
                rows = found.Data!.Transactions;
                chips = ReportFilterChips.From(r.Filter!);
            }

            var name = (await profile.GetCurrentProfileAsync()).Data?.DisplayName;
            var title = string.IsNullOrWhiteSpace(r.Title) ? (r.Ids is { Count: > 0 } ? "Movimientos seleccionados" : "Movimientos") : r.Title.Trim();
            var file = PdfFileNames.Transactions(rows.Count > 0 ? rows.Min(t => t.Date) : null, rows.Count > 0 ? rows.Max(t => t.Date) : null);
            return (await print.GenerateReportAsync(rows, new PdfContext(title, name, chips))).ToPdf(file);
        }).RequireRateLimiting("costly");

        g.MapPost("/loans/statement", async (LoanStatementRequest r, ILoanService loans, IUserProfileService profile, ILoanPrintService print, ITimeZoneService tz) =>
        {
            if (string.IsNullOrWhiteSpace(r.Contact) || r.Contact.Length > 200)
                return Results.Problem("Solicitud inválida.", statusCode: StatusCodes.Status400BadRequest);

            var all = await loans.GetAllAsync();
            if (!all.Success) return Results.Problem(all.Message, statusCode: StatusCodes.Status400BadRequest);

            // The list view may omit installments and payments, so each loan is read whole, as the Blazor page does.
            var full = new List<LoanDto>();
            foreach (var l in all.Data!.Where(l => string.Equals(l.ContactName.Trim(), r.Contact.Trim(), StringComparison.OrdinalIgnoreCase)).OrderBy(l => l.StartDate))
            {
                var one = await loans.GetByIdAsync(l.Id);
                if (one.Success && one.Data is not null) full.Add(one.Data);
            }
            if (full.Count == 0) return Results.Problem(OperationMessages.NotFound, statusCode: StatusCodes.Status404NotFound);

            var name = (await profile.GetCurrentProfileAsync()).Data?.DisplayName;
            var file = PdfFileNames.LoanStatement(full[0].ContactName, tz.GetLocalTimeInConfiguredTimeZone());
            return (await print.GenerateReportAsync(full, name)).ToPdf(file);
        }).RequireRateLimiting("costly");
        return app;
    }

    public static IEndpointRouteBuilder MapTextImportEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/text-import").RequireAuthorization().WithTags("TextImport");
        g.RequireFeature(AppFeatures.SmsImport);

        g.MapPost("/analyze", async (TextRequest r, ITextImportService s) =>
            r.Text.Length > 10_000
                ? Results.Problem("The text is too long (10,000 characters at most).", statusCode: StatusCodes.Status400BadRequest)
                : (await s.AnalyzeAsync(r.Text)).ToHttp()).RequireRateLimiting("costly");
        g.MapPut("/training/{id:int}/feedback", async (int id, FeedbackRequest r, ITextImportService s) =>
        {
            await s.UpdateTrainingFeedbackAsync(id, r.Feedback);
            return Results.NoContent();
        });
        return app;
    }

    public static IEndpointRouteBuilder MapEmailImportEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/email-import").RequireAuthorization().WithTags("EmailImport");
        // Open to everyone: losing the feature must not stop someone from seeing and revoking their Gmail access.
        g.MapGet("/connection", async (IEmailImportService s) => (await s.GetConnectionAsync()).ToHttp());
        g.MapDelete("/connection", async (IEmailImportService s) => (await s.DisconnectAsync()).ToHttp());
        g = g.MapGroup("").RequireFeature(AppFeatures.EmailImport);

        // OAuth for SPAs: the state is a short-lived signed value bound to the user (CSRF), no cookie involved.
        // GmailSettings:RedirectUri must point at the frontend page that receives ?code&state.
        g.MapGet("/authorization-url", (IGmailApiClient client, ICurrentUserService user, IDataProtectionProvider dp) =>
        {
            var state = dp.CreateProtector("gmail-oauth-state").ToTimeLimitedDataProtector().Protect(user.UserId.ToString()!, TimeSpan.FromMinutes(10));
            return Results.Ok(new { url = client.BuildAuthorizationUrl(state) });
        });
        g.MapPost("/connect", async (GmailConnectRequest r, IEmailImportService s, ICurrentUserService user, IDataProtectionProvider dp, IErrorLogService log) =>
        {
            try
            {
                if (dp.CreateProtector("gmail-oauth-state").ToTimeLimitedDataProtector().Unprotect(r.State) == user.UserId.ToString())
                    return (await s.CompleteConnectionAsync(r.Code)).ToHttp();
            }
            catch (System.Security.Cryptography.CryptographicException) { }
            await log.LogMessageAsync("Gmail OAuth connect failed state validation.");
            return Results.Problem("Invalid or expired sign-in request. Please try again.", statusCode: StatusCodes.Status400BadRequest);
        }).RequireNonBlankStrings();
        g.MapPut("/auto-sync", async (AutoSyncRequest r, IEmailImportService s) => (await s.SetAutoSyncAsync(r.Enabled, r.IntervalMinutes)).ToHttp());
        g.MapGet("/rules", async (IEmailImportService s) => (await s.GetRulesAsync()).ToHttp());
        g.MapPut("/rules", async (EmailImportRuleDto dto, IEmailImportService s) => (await s.SaveRuleAsync(dto)).ToHttp()).Validate<EmailImportRuleDto>();
        g.MapDelete("/rules/{id:int}", async (int id, IEmailImportService s) => (await s.DeleteRuleAsync(id)).ToHttp());
        g.MapPost("/sync", async (IEmailImportService s) => (await s.SyncNowAsync()).ToHttp());
        g.MapGet("/pending", async (IEmailImportService s) => (await s.GetPendingAsync()).ToHttp());
        g.MapPost("/review-suggestions", async (List<int> itemIds, IEmailImportService s) => (await s.GetReviewSuggestionsAsync(itemIds)).ToHttp());
        g.MapPost("/items/{id:int}/imported", async (int id, IEmailImportService s) => (await s.MarkImportedAsync(id)).ToHttp());
        g.MapPost("/items/{id:int}/dismiss", async (int id, IEmailImportService s) => (await s.DismissAsync(id)).ToHttp());
        return app;
    }
}

public record AutoSyncRequest(bool Enabled, int IntervalMinutes);
public record GmailConnectRequest(string Code, string State);
