using MoneyTracker.Application.DTOs.Loans;

namespace MoneyTracker.Api.Endpoints;

public record ForgiveLoanRequest(string? Reason);

public static class GoalLoanEndpoints
{
    public static IEndpointRouteBuilder MapGoalEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/goals").RequireAuthorization().WithTags("Goals");

        g.MapGet("/", async (ISavingsGoalService s) => (await s.GetAllAsync()).ToHttp());
        g.MapGet("/{id:int}", async (int id, ISavingsGoalService s) => (await s.GetByIdAsync(id)).ToHttp());
        g.MapPost("/", async (SavingsGoalDto dto, ISavingsGoalService s) => (await s.CreateAsync(dto)).ToHttp());
        g.MapPut("/{id:int}", async (int id, SavingsGoalDto dto, ISavingsGoalService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        });
        g.MapDelete("/{id:int}", async (int id, ISavingsGoalService s) => (await s.DeleteAsync(id)).ToHttp());
        g.MapPost("/{id:int}/toggle-completed", async (int id, ISavingsGoalService s) => (await s.ToggleCompletedAsync(id)).ToHttp());
        g.MapPost("/contributions", async (SavingsContributionDto dto, ISavingsGoalService s) => (await s.AddContributionAsync(dto)).ToHttp());
        g.MapPut("/contributions/{contributionId:int}", async (int contributionId, SavingsContributionDto dto, ISavingsGoalService s) =>
        {
            dto.Id = contributionId;
            return (await s.UpdateContributionAsync(dto)).ToHttp();
        });
        g.MapDelete("/contributions/{contributionId:int}", async (int contributionId, ISavingsGoalService s) => (await s.DeleteContributionAsync(contributionId)).ToHttp());
        return app;
    }

    public static IEndpointRouteBuilder MapLoanEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/loans").RequireAuthorization().WithTags("Loans");

        g.MapGet("/", async (ILoanService s) => (await s.GetAllAsync()).ToHttp());
        g.MapGet("/{id:int}", async (int id, ILoanService s) => (await s.GetByIdAsync(id)).ToHttp());
        g.MapPost("/", async (CreateLoanDto dto, ILoanService s) => (await s.CreateAsync(dto)).ToHttp());
        g.MapPut("/{id:int}", async (int id, LoanDto dto, ILoanService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        });
        g.MapDelete("/{id:int}", async (int id, ILoanService s) => (await s.DeleteAsync(id)).ToHttp());
        g.MapPost("/{id:int}/mark-paid-off", async (int id, ILoanService s) => (await s.MarkPaidOffAsync(id)).ToHttp());
        g.MapPost("/{id:int}/forgive", async (int id, ForgiveLoanRequest r, ILoanService s) => (await s.ForgiveAsync(id, r.Reason)).ToHttp());
        g.MapPost("/{id:int}/reopen", async (int id, ILoanService s) => (await s.ReopenAsync(id)).ToHttp());
        g.MapPost("/{id:int}/installments/regenerate", async (int id, ILoanService s) => (await s.RegenerateInstallmentsAsync(id)).ToHttp());
        g.MapPut("/installments", async (LoanInstallmentDto dto, ILoanService s) => (await s.UpdateInstallmentAsync(dto)).ToHttp());
        g.MapPost("/payments", async (AddLoanPaymentDto dto, ILoanService s) => (await s.AddPaymentAsync(dto)).ToHttp());
        g.MapPut("/payments", async (UpdateLoanPaymentDto dto, ILoanService s) => (await s.UpdatePaymentAsync(dto)).ToHttp());
        g.MapDelete("/payments/{paymentId:int}", async (int paymentId, ILoanService s) => (await s.DeletePaymentAsync(paymentId)).ToHttp());
        g.MapPost("/payments/{paymentId:int}/restore", async (int paymentId, ILoanService s) => (await s.RestorePaymentAsync(paymentId)).ToHttp());
        g.MapGet("/payments/by-transaction/{transactionId:int}", async (int transactionId, ILoanService s) => (await s.GetPaymentByTransactionIdAsync(transactionId)).ToHttp());
        return app;
    }
}
