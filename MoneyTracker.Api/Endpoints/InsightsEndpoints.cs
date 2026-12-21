using Microsoft.AspNetCore.DataProtection;

namespace MoneyTracker.Api.Endpoints;

public record TextRequest(string Text);
public record FeedbackRequest(AiUserFeedback Feedback);
public record AiAnalysisRequest<T>(T Report, bool ForceRefresh);
public record TransactionsPdfRequest(string Title, List<TransactionDto> Transactions);
public record LoansPdfRequest(List<LoanDto> Loans);

public static class InsightsEndpoints
{
    private const int MaxPdfRows = 5000;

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
        g.MapPost("/monthly/ai-analysis", async (AiAnalysisRequest<MonthlyReportDto> r, IReportService s) => (await s.GetAiAnalysisAsync(r.Report, r.ForceRefresh)).ToHttp());
        g.MapGet("/monthly/ai-analysis", async (int year, int month, IReportService s) => (await s.GetCachedAiAnalysisAsync(year, month)).ToHttp());
        g.MapPost("/range/ai-analysis", async (AiAnalysisRequest<DateRangeReportDto> r, IReportService s) => (await s.GetRangeAiAnalysisAsync(r.Report, r.ForceRefresh)).ToHttp());
        g.MapGet("/range/ai-analysis", async (DateOnly from, DateOnly to, IReportService s) => (await s.GetCachedRangeAiAnalysisAsync(from, to)).ToHttp());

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
                : (await s.GenerateReportAsync(r.Transactions, r.Title)).ToPdf("transactions.pdf"));
        g.MapPost("/loans/pdf", async (LoansPdfRequest r, ILoanPrintService s) =>
            r.Loans.Count > MaxPdfRows
                ? Results.Problem("Too many rows.", statusCode: StatusCodes.Status400BadRequest)
                : (await s.GenerateReportAsync(r.Loans)).ToPdf("loans.pdf"));
        return app;
    }

    public static IEndpointRouteBuilder MapTextImportEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/text-import").RequireAuthorization().WithTags("TextImport");

        g.MapPost("/analyze", async (TextRequest r, ITextImportService s) => (await s.AnalyzeAsync(r.Text)).ToHttp());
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
        g.MapGet("/connection", async (IEmailImportService s) => (await s.GetConnectionAsync()).ToHttp());
        g.MapDelete("/connection", async (IEmailImportService s) => (await s.DisconnectAsync()).ToHttp());
        g.MapPut("/auto-sync", async (AutoSyncRequest r, IEmailImportService s) => (await s.SetAutoSyncAsync(r.Enabled, r.IntervalMinutes)).ToHttp());
        g.MapGet("/rules", async (IEmailImportService s) => (await s.GetRulesAsync()).ToHttp());
        g.MapPut("/rules", async (EmailImportRuleDto dto, IEmailImportService s) => (await s.SaveRuleAsync(dto)).ToHttp());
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
