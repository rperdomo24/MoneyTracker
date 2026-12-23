using MoneyTracker.Application.Common;
using MoneyTracker.Application.Common.Reports;
using MoneyTracker.Application.DTOs.Auth;
using MoneyTracker.Application.DTOs.Gmail;
using static MoneyTracker.ApiClient.ApiHttpClient;

namespace MoneyTracker.ApiClient.Services;

public class ApiUserProfileService(ApiHttpClient api) : IUserProfileService
{
    public Task<OperationResult<UserProfileSettingsDto>> GetCurrentProfileAsync() => api.GetAsync<UserProfileSettingsDto>("profile");
    public Task<OperationResult> UpdateDisplayNameAsync(string? displayName) => api.SendAsync(HttpMethod.Put, "profile/display-name", new { displayName });
    public Task<OperationResult> UpdateTwoFactorPreferenceAsync(bool enabled) => api.SendAsync(HttpMethod.Put, "profile/two-factor", new { enabled });
    public Task<OperationResult> ChangePasswordAsync(string currentPassword, string newPassword) =>
        api.SendAsync(HttpMethod.Put, "profile/password", new { currentPassword, newPassword });
    public Task<OperationResult<string?>> UpdateAvatarAsync(string contentType, byte[] content) =>
        api.UploadAsync<string?>("profile/avatar", "avatar", contentType, content, method: HttpMethod.Put);
    public Task<OperationResult> RemoveAvatarAsync() => api.SendAsync(HttpMethod.Delete, "profile/avatar");
    public Task<OperationResult> UpdateNearLimitAsync(int percent) => api.SendAsync(HttpMethod.Put, "profile/near-limit", new { percent });
}

public class ApiUserInvitationService(ApiHttpClient api) : IUserInvitationService
{
    public Task<OperationResult<UserInvitationResultDto>> CreateOrResendAsync(CreateUserInvitationDto dto, CancellationToken cancellationToken = default) =>
        api.SendAsync<UserInvitationResultDto>(HttpMethod.Post, "invitations", dto);

    public Task<OperationResult<IReadOnlyList<UserInvitationDto>>> ListAsync(CancellationToken cancellationToken = default) =>
        api.GetAsync<IReadOnlyList<UserInvitationDto>>("invitations");

    public Task<OperationResult<UserInvitationDetailsDto>> GetValidInvitationAsync(string token, CancellationToken cancellationToken = default) =>
        api.GetAsync<UserInvitationDetailsDto>($"auth/invitations/{Uri.EscapeDataString(token)}");

    // Acceptance happens server-side inside invite-register; there is nothing for a client to mark.
    public Task<OperationResult> MarkAcceptedAsync(int invitationId, CancellationToken cancellationToken = default) =>
        Task.FromResult(OperationResult.Fail("Invitations are accepted through registration."));
}

public class ApiEmailConfirmationService(ApiHttpClient api) : IEmailConfirmationService
{
    public Task<OperationResult> ConfirmEmailAsync(string? userId, string? code, CancellationToken cancellationToken = default) =>
        api.SendAsync(HttpMethod.Post, "auth/confirm-email", new { userId, code });

    // The API builds the confirmation link from its own PublicBaseUrl, so the client-side base URL is ignored.
    public async Task<OperationResult<bool>> ResendConfirmationEmailAsync(string normalizedEmail, string publicBaseUrl, CancellationToken cancellationToken = default)
    {
        var r = await api.SendAsync<ResendConfirmationResult>(HttpMethod.Post, "auth/resend-confirmation", new { email = normalizedEmail });
        return r.Success ? OperationResult<bool>.Ok(r.Data?.AlreadyConfirmed ?? false, r.Data?.Message ?? string.Empty) : OperationResult<bool>.Fail(r.Message);
    }
}

public record ResendConfirmationResult(string Message, bool AlreadyConfirmed);

public class ApiEmailImportService(ApiHttpClient api) : IEmailImportService
{
    public Task<OperationResult<GmailConnectionDto?>> GetConnectionAsync() => api.GetAsync<GmailConnectionDto?>("email-import/connection");
    public Task<OperationResult> DisconnectAsync() => api.SendAsync(HttpMethod.Delete, "email-import/connection");
    public Task<OperationResult> SetAutoSyncAsync(bool enabled, int intervalMinutes) => api.SendAsync(HttpMethod.Put, "email-import/auto-sync", new { enabled, intervalMinutes });
    public Task<OperationResult<List<EmailImportRuleDto>>> GetRulesAsync() => api.GetAsync<List<EmailImportRuleDto>>("email-import/rules");
    public Task<OperationResult> SaveRuleAsync(EmailImportRuleDto dto) => api.SendAsync(HttpMethod.Put, "email-import/rules", dto);
    public Task<OperationResult> DeleteRuleAsync(int id) => api.SendAsync(HttpMethod.Delete, $"email-import/rules/{id}");
    public Task<OperationResult<int>> SyncNowAsync() => api.SendAsync<int>(HttpMethod.Post, "email-import/sync");
    public Task<OperationResult<List<EmailImportItemDto>>> GetPendingAsync() => api.GetAsync<List<EmailImportItemDto>>("email-import/pending");
    public Task<OperationResult<List<EmailReviewSuggestionDto>>> GetReviewSuggestionsAsync(IReadOnlyCollection<int> itemIds) =>
        api.SendAsync<List<EmailReviewSuggestionDto>>(HttpMethod.Post, "email-import/review-suggestions", itemIds);
    public Task<OperationResult> MarkImportedAsync(int itemId) => api.SendAsync(HttpMethod.Post, $"email-import/items/{itemId}/imported");
    public Task<OperationResult> DismissAsync(int itemId) => api.SendAsync(HttpMethod.Post, $"email-import/items/{itemId}/dismiss");

    // Gmail OAuth: the API signs the state, Google redirects the browser to the UI, the UI hands code+state back here.
    public async Task<OperationResult<string>> GetAuthorizationUrlAsync()
    {
        var r = await api.GetAsync<AuthorizationUrlResult>("email-import/authorization-url");
        return r.Success ? OperationResult<string>.Ok(r.Data!.Url) : OperationResult<string>.Fail(r.Message);
    }

    public Task<OperationResult> ConnectAsync(string code, string state) =>
        api.SendAsync(HttpMethod.Post, "email-import/connect", new { code, state });

    // The interface method has no state argument, which the API requires; the UI uses ConnectAsync(code, state).
    public Task<OperationResult> CompleteConnectionAsync(string code) =>
        Task.FromResult(OperationResult.Fail("Gmail connection requires the OAuth state."));

    private record AuthorizationUrlResult(string Url);
}

public class ApiTextImportService(ApiHttpClient api) : ITextImportService
{
    public Task<OperationResult<TextImportAnalysisDto>> AnalyzeAsync(string rawText) =>
        api.SendAsync<TextImportAnalysisDto>(HttpMethod.Post, "text-import/analyze", new { text = rawText });

    public async Task UpdateTrainingFeedbackAsync(int trainingDataId, AiUserFeedback feedback) =>
        await api.SendAsync(HttpMethod.Put, $"text-import/training/{trainingDataId}/feedback", new { feedback });
}

public class ApiTransactionPrintService(ApiHttpClient api) : ITransactionPrintService
{
    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<TransactionDto> transactions, string title) =>
        api.SendForBytesAsync(HttpMethod.Post, "reports/transactions/pdf", new { title, transactions });

    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<TransactionDto> transactions, PdfContext context) =>
        GenerateReportAsync(transactions, context.Title);
}

public class ApiLoanPrintService(ApiHttpClient api) : ILoanPrintService
{
    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<LoanDto> loans) =>
        api.SendForBytesAsync(HttpMethod.Post, "reports/loans/pdf", new { loans });

    public Task<OperationResult<byte[]>> GenerateReportAsync(IList<LoanDto> loans, string? preparedBy) => GenerateReportAsync(loans);
}

public class ApiReportPreferenceService(ApiHttpClient api) : IReportPreferenceService
{
    public async Task<MonthlyReportStateDto?> GetMonthlyAsync() => (await api.GetAsync<MonthlyReportStateDto?>("reports/monthly/preference")).Data;
    public async Task SaveMonthlyAsync(MonthlyReportStateDto state) => await api.SendAsync(HttpMethod.Put, "reports/monthly/preference", state);
}
