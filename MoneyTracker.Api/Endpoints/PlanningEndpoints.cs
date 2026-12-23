using Hangfire;
using MoneyTracker.Infrastructure.Jobs;
using MoneyTracker.Application.Common;

namespace MoneyTracker.Api.Endpoints;

public record StatusRequest(RecurringStatus Status);
public record EnabledRequest(bool Enabled);
public record ReorderRequest(List<int> OrderedIds);

public static class PlanningEndpoints
{
    public static IEndpointRouteBuilder MapRecurringEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/recurring-transactions").RequireAuthorization().WithTags("Recurring");

        g.MapGet("/", async (IRecurringTransactionService s) => (await s.GetAllAsync()).ToHttp());
        g.MapGet("/{id:int}", async (int id, IRecurringTransactionService s) => (await s.GetByIdAsync(id)).ToHttp());
        g.MapPost("/", async (RecurringTransactionDto dto, IRecurringTransactionService s, IBackgroundJobClient jobs) => Generate(await s.CreateAsync(dto), jobs));
        g.MapPut("/{id:int}", async (int id, RecurringTransactionDto dto, IRecurringTransactionService s, IBackgroundJobClient jobs) =>
        {
            dto.Id = id;
            return Generate(await s.UpdateAsync(dto), jobs);
        });
        g.MapPost("/{id:int}/register", async (int id, RegisterOccurrenceRequest r, RecurringTransactionGeneratorJob job) =>
            (await job.RegisterAsync(id, r)).ToHttp());
        g.MapDelete("/{id:int}", async (int id, IRecurringTransactionService s) => (await s.DeleteAsync(id)).ToHttp());
        g.MapPut("/{id:int}/status", async (int id, StatusRequest r, IRecurringTransactionService s, IBackgroundJobClient jobs) => Generate(await s.SetStatusAsync(id, r.Status), jobs));
        return app;
    }

    // What was just saved may be due today, and the daily job has already run.
    private static IResult Generate(OperationResult result, IBackgroundJobClient jobs)
    {
        if (result.Success) jobs.Enqueue<RecurringTransactionGeneratorJob>(job => job.ExecuteAsync());
        return result.ToHttp();
    }

    public static IEndpointRouteBuilder MapCalendarEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/calendar").RequireAuthorization().WithTags("Calendar");

        g.MapGet("/events", async (int year, int month, ICalendarService s) => (await s.GetMonthEventsAsync(year, month)).ToHttp());
        g.MapGet("/day-totals", async (int year, int month, ICalendarService s) =>
        {
            var r = await s.GetMonthDayTotalsAsync(year, month);
            // Tuples do not serialize with System.Text.Json; expose a named shape.
            return r.Success
                ? Results.Ok(r.Data!.ToDictionary(x => x.Key, x => new { income = x.Value.Income, expense = x.Value.Expense }))
                : OperationResult<object>.Fail(r.Message).ToHttp();
        });
        g.MapGet("/day-balance/{date}", async (DateOnly date, ICalendarService s) => (await s.GetDayBalanceAsync(date)).ToHttp());

        g.MapGet("/reminders", async (int year, int month, ICalendarReminderService s) => (await s.GetByMonthAsync(year, month)).ToHttp());
        g.MapPost("/reminders", async (CalendarReminderDto dto, ICalendarReminderService s) => (await s.CreateAsync(dto)).ToHttp()).Validate<CalendarReminderDto>();
        g.MapPut("/reminders/{id:int}", async (int id, CalendarReminderDto dto, ICalendarReminderService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        }).Validate<CalendarReminderDto>();
        g.MapDelete("/reminders/{id:int}", async (int id, ICalendarReminderService s) => (await s.DeleteAsync(id)).ToHttp());
        return app;
    }

    public static IEndpointRouteBuilder MapNotificationEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/notifications").RequireAuthorization().WithTags("Notifications");

        g.MapGet("/", async (int? count, INotificationService s) => (await s.GetRecentAsync(count ?? 20)).ToHttp());
        g.MapGet("/credit-alerts", async (INotificationService s) => (await s.GetUnreadCreditAlertsAsync()).ToHttp());
        g.MapGet("/unread-count", async (INotificationService s) => (await s.GetUnreadCountAsync()).ToHttp());
        g.MapPost("/{id:int}/read", async (int id, INotificationService s) => (await s.MarkReadAsync(id)).ToHttp());
        g.MapPost("/read-all", async (INotificationService s) => (await s.MarkAllReadAsync()).ToHttp());
        g.MapDelete("/{id:int}", async (int id, INotificationService s) => (await s.DismissAsync(id)).ToHttp());
        g.MapDelete("/read", async (INotificationService s) => (await s.DismissReadAsync()).ToHttp());
        return app;
    }

    public static IEndpointRouteBuilder MapCardBenefitEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/card-benefits").RequireAuthorization().WithTags("CardBenefits");

        g.MapGet("/", async (ICardBenefitService s) => (await s.GetAllAsync()).ToHttp());
        g.MapGet("/by-account/{accountId:int}", async (int accountId, ICardBenefitService s) => (await s.GetByAccountAsync(accountId)).ToHttp());
        g.MapGet("/{id:int}", async (int id, ICardBenefitService s) => (await s.GetByIdAsync(id)).ToHttp());
        g.MapPost("/", async (CardBenefitDto dto, ICardBenefitService s) => (await s.CreateAsync(dto)).ToHttp());
        g.MapPut("/{id:int}", async (int id, CardBenefitDto dto, ICardBenefitService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        });
        g.MapDelete("/{id:int}", async (int id, ICardBenefitService s) => (await s.DeleteAsync(id)).ToHttp());
        return app;
    }

    public static IEndpointRouteBuilder MapRuleEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/rules").RequireAuthorization().WithTags("Rules");

        g.MapGet("/", async (ITransactionRuleService s) => (await s.GetAllAsync()).ToHttp());
        g.MapGet("/{id:int}", async (int id, ITransactionRuleService s) => (await s.GetByIdAsync(id)).ToHttp());
        g.MapPost("/", async (TransactionRuleDto dto, ITransactionRuleService s) => (await s.CreateAsync(dto)).ToHttp());
        g.MapPut("/{id:int}", async (int id, TransactionRuleDto dto, ITransactionRuleService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        });
        g.MapDelete("/{id:int}", async (int id, ITransactionRuleService s) => (await s.DeleteAsync(id)).ToHttp());
        g.MapPut("/{id:int}/enabled", async (int id, EnabledRequest r, ITransactionRuleService s) => (await s.ToggleEnabledAsync(id, r.Enabled)).ToHttp());
        g.MapGet("/preview", async (int? ruleId, ITransactionRuleService s) => (await s.PreviewAsync(ruleId)).ToHttp());
        g.MapPost("/apply", async (ITransactionRuleService s) => (await s.ApplyRulesAsync()).ToHttp());
        g.MapPost("/apply-to-transaction/{transactionId:int}", async (int transactionId, ITransactionRuleService s) =>
        {
            await s.ApplyRulesToNewTransactionAsync(transactionId);
            return Results.NoContent();
        });
        g.MapPost("/{id:int}/apply", async (int id, ITransactionRuleService s) => (await s.ApplyRuleAsync(id)).ToHttp());
        g.MapPut("/order", async (ReorderRequest r, ITransactionRuleService s) => (await s.ReorderAsync(r.OrderedIds)).ToHttp());
        return app;
    }
}
