using MoneyTracker.Application.Common;
using static MoneyTracker.ApiClient.ApiHttpClient;

namespace MoneyTracker.ApiClient.Services;

public class ApiBudgetProposalService(ApiHttpClient api) : IBudgetProposalService
{
    public Task<OperationResult<BudgetProposalDto>> GetAsync() => api.GetAsync<BudgetProposalDto>("budgets/proposal");
}

public class ApiBudgetService(ApiHttpClient api) : IBudgetService
{
    public Task<OperationResult<BudgetDto>> GetByIdAsync(int id) => api.GetAsync<BudgetDto>($"budgets/{id}");
    public Task<OperationResult<bool>> CreateOrUpdateAsync(BudgetDto dto) => api.SendAsync<bool>(HttpMethod.Put, "budgets", dto);
    public Task<OperationResult<bool>> DeleteAsync(int id) => api.SendAsync<bool>(HttpMethod.Delete, $"budgets/{id}");
    public Task<OperationResult<List<BudgetWithUsageDto>>> GetMonthlyWithUsageAsync(int year, int month, int halfMonth = 0) =>
        api.GetAsync<List<BudgetWithUsageDto>>(Url("budgets/monthly", ("year", year), ("month", month), ("halfMonth", halfMonth)));
    public Task<OperationResult<int>> CopyMonthAsync(int fromYear, int fromMonth, int toYear, int toMonth) =>
        api.SendAsync<int>(HttpMethod.Post, "budgets/copy-month", new { fromYear, fromMonth, toYear, toMonth });
}

public class ApiRecurringTransactionService(ApiHttpClient api) : IRecurringTransactionService
{
    public Task<OperationResult<List<RecurringTransactionDto>>> GetAllAsync() => api.GetAsync<List<RecurringTransactionDto>>("recurring-transactions");
    public Task<OperationResult<RecurringTransactionDto>> GetByIdAsync(int id) => api.GetAsync<RecurringTransactionDto>($"recurring-transactions/{id}");
    public Task<OperationResult> CreateAsync(RecurringTransactionDto dto) => api.SendAsync(HttpMethod.Post, "recurring-transactions", dto);
    public Task<OperationResult> UpdateAsync(RecurringTransactionDto dto) => api.SendAsync(HttpMethod.Put, $"recurring-transactions/{dto.Id}", dto);
    public Task<OperationResult> DeleteAsync(int id) => api.SendAsync(HttpMethod.Delete, $"recurring-transactions/{id}");
    public Task<OperationResult> SetStatusAsync(int id, RecurringStatus status) => api.SendAsync(HttpMethod.Put, $"recurring-transactions/{id}/status", new { status });
}

public class ApiCalendarService(ApiHttpClient api) : ICalendarService
{
    private sealed record DayTotals(decimal Income, decimal Expense);

    public Task<OperationResult<Dictionary<int, List<CalendarEventDto>>>> GetMonthEventsAsync(int year, int month) =>
        api.GetAsync<Dictionary<int, List<CalendarEventDto>>>(Url("calendar/events", ("year", year), ("month", month)));

    public async Task<OperationResult<Dictionary<int, (decimal Income, decimal Expense)>>> GetMonthDayTotalsAsync(int year, int month)
    {
        var r = await api.GetAsync<Dictionary<int, DayTotals>>(Url("calendar/day-totals", ("year", year), ("month", month)));
        return r.Success
            ? OperationResult<Dictionary<int, (decimal Income, decimal Expense)>>.Ok(
                (r.Data ?? []).ToDictionary(x => x.Key, x => (x.Value.Income, x.Value.Expense)), r.Message)
            : OperationResult<Dictionary<int, (decimal Income, decimal Expense)>>.Fail(r.Message);
    }

    public Task<OperationResult<TransactionSummaryDto>> GetDayBalanceAsync(DateOnly date) =>
        api.GetAsync<TransactionSummaryDto>($"calendar/day-balance/{date:yyyy-MM-dd}");
}

public class ApiCalendarReminderService(ApiHttpClient api) : ICalendarReminderService
{
    public Task<OperationResult<List<CalendarReminderDto>>> GetByMonthAsync(int year, int month) =>
        api.GetAsync<List<CalendarReminderDto>>(Url("calendar/reminders", ("year", year), ("month", month)));
    public Task<OperationResult> CreateAsync(CalendarReminderDto dto) => api.SendAsync(HttpMethod.Post, "calendar/reminders", dto);
    public Task<OperationResult> UpdateAsync(CalendarReminderDto dto) => api.SendAsync(HttpMethod.Put, $"calendar/reminders/{dto.Id}", dto);
    public Task<OperationResult> DeleteAsync(int id) => api.SendAsync(HttpMethod.Delete, $"calendar/reminders/{id}");
}

public class ApiSavingsGoalService(ApiHttpClient api) : ISavingsGoalService
{
    public Task<OperationResult<List<SavingsGoalDto>>> GetAllAsync() => api.GetAsync<List<SavingsGoalDto>>("goals");
    public Task<OperationResult<SavingsGoalDto>> GetByIdAsync(int id) => api.GetAsync<SavingsGoalDto>($"goals/{id}");
    public Task<OperationResult> CreateAsync(SavingsGoalDto dto) => api.SendAsync(HttpMethod.Post, "goals", dto);
    public Task<OperationResult> UpdateAsync(SavingsGoalDto dto) => api.SendAsync(HttpMethod.Put, $"goals/{dto.Id}", dto);
    public Task<OperationResult> DeleteAsync(int id) => api.SendAsync(HttpMethod.Delete, $"goals/{id}");
    public Task<OperationResult> AddContributionAsync(SavingsContributionDto dto) => api.SendAsync(HttpMethod.Post, "goals/contributions", dto);
    public Task<OperationResult> UpdateContributionAsync(SavingsContributionDto dto) => api.SendAsync(HttpMethod.Put, $"goals/contributions/{dto.Id}", dto);
    public Task<OperationResult> DeleteContributionAsync(int contributionId) => api.SendAsync(HttpMethod.Delete, $"goals/contributions/{contributionId}");
    public Task<OperationResult> ToggleCompletedAsync(int id) => api.SendAsync(HttpMethod.Post, $"goals/{id}/toggle-completed");
}

public class ApiLoanService(ApiHttpClient api) : ILoanService
{
    public Task<OperationResult<List<LoanDto>>> GetAllAsync() => api.GetAsync<List<LoanDto>>("loans");
    public Task<OperationResult<LoanDto>> GetByIdAsync(int id) => api.GetAsync<LoanDto>($"loans/{id}");
    public Task<OperationResult> CreateAsync(CreateLoanDto dto) => api.SendAsync(HttpMethod.Post, "loans", dto);
    public Task<OperationResult> UpdateAsync(LoanDto dto) => api.SendAsync(HttpMethod.Put, $"loans/{dto.Id}", dto);
    public Task<OperationResult> DeleteAsync(int id) => api.SendAsync(HttpMethod.Delete, $"loans/{id}");
    public Task<OperationResult> AddPaymentAsync(AddLoanPaymentDto dto) => api.SendAsync(HttpMethod.Post, "loans/payments", dto);
    public Task<OperationResult> UpdatePaymentAsync(UpdateLoanPaymentDto dto) => api.SendAsync(HttpMethod.Put, "loans/payments", dto);
    public Task<OperationResult> DeletePaymentAsync(int paymentId) => api.SendAsync(HttpMethod.Delete, $"loans/payments/{paymentId}");
    public Task<OperationResult> RestorePaymentAsync(int paymentId) => api.SendAsync(HttpMethod.Post, $"loans/payments/{paymentId}/restore");
    public Task<OperationResult<LoanPaymentDto?>> GetPaymentByTransactionIdAsync(int transactionId) =>
        api.GetAsync<LoanPaymentDto?>($"loans/payments/by-transaction/{transactionId}");
    public Task<OperationResult> MarkPaidOffAsync(int id) => api.SendAsync(HttpMethod.Post, $"loans/{id}/mark-paid-off");
    public Task<OperationResult> ForgiveAsync(int id, string? reason) => api.SendAsync(HttpMethod.Post, $"loans/{id}/forgive", new { reason });
    public Task<OperationResult> ReopenAsync(int id) => api.SendAsync(HttpMethod.Post, $"loans/{id}/reopen");
    public Task<OperationResult> RegenerateInstallmentsAsync(int loanId) => api.SendAsync(HttpMethod.Post, $"loans/{loanId}/installments/regenerate");
    public Task<OperationResult> UpdateInstallmentAsync(LoanInstallmentDto dto) => api.SendAsync(HttpMethod.Put, "loans/installments", dto);
}

public class ApiCardBenefitService(ApiHttpClient api) : ICardBenefitService
{
    public Task<OperationResult<List<CardBenefitDto>>> GetAllAsync() => api.GetAsync<List<CardBenefitDto>>("card-benefits");
    public Task<OperationResult<List<CardBenefitDto>>> GetByAccountAsync(int accountId) => api.GetAsync<List<CardBenefitDto>>($"card-benefits/by-account/{accountId}");
    public Task<OperationResult<CardBenefitDto>> GetByIdAsync(int id) => api.GetAsync<CardBenefitDto>($"card-benefits/{id}");
    public Task<OperationResult<bool>> CreateAsync(CardBenefitDto dto) => api.SendAsync<bool>(HttpMethod.Post, "card-benefits", dto);
    public Task<OperationResult<bool>> UpdateAsync(CardBenefitDto dto) => api.SendAsync<bool>(HttpMethod.Put, $"card-benefits/{dto.Id}", dto);
    public Task<OperationResult<bool>> DeleteAsync(int id) => api.SendAsync<bool>(HttpMethod.Delete, $"card-benefits/{id}");
}
