using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Common.TextImport;
using MoneyTracker.Application.DTOs.Gmail;
using MoneyTracker.Application.DTOs.TextImport;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Mappers.Gmail;
using MoneyTracker.Domain.Const;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums;
using MoneyTracker.Domain.Enums.Category;
using MoneyTracker.Domain.Enums.Transaction;
using MoneyTracker.Domain.Interfaces;

namespace MoneyTracker.Application.Services
{
    public class EmailImportService : IEmailImportService
    {
        private readonly IGmailConnectionRepository _connectionRepo;
        private readonly IEmailImportRuleRepository _ruleRepo;
        private readonly IEmailImportItemRepository _itemRepo;
        private readonly IGmailApiClient _gmailClient;
        private readonly IEmailSyncEngine _syncEngine;
        private readonly IEmailSyncScheduler _scheduler;
        private readonly ITenantContext _tenantContext;
        private readonly ITokenProtector _protector;
        private readonly ITextImportService _textImportService;
        private readonly IAccountRepository _accountRepo;
        private readonly ITransactionRepository _transactionRepo;
        private readonly ILogger<EmailImportService> _logger;

        public EmailImportService(
            IGmailConnectionRepository connectionRepo,
            IEmailImportRuleRepository ruleRepo,
            IEmailImportItemRepository itemRepo,
            IGmailApiClient gmailClient,
            IEmailSyncEngine syncEngine,
            IEmailSyncScheduler scheduler,
            ITenantContext tenantContext,
            ITokenProtector protector,
            ITextImportService textImportService,
            IAccountRepository accountRepo,
            ITransactionRepository transactionRepo,
            ILogger<EmailImportService> logger)
        {
            _connectionRepo = connectionRepo;
            _ruleRepo = ruleRepo;
            _itemRepo = itemRepo;
            _gmailClient = gmailClient;
            _syncEngine = syncEngine;
            _scheduler = scheduler;
            _tenantContext = tenantContext;
            _protector = protector;
            _textImportService = textImportService;
            _accountRepo = accountRepo;
            _transactionRepo = transactionRepo;
            _logger = logger;
        }

        public async Task<OperationResult<GmailConnectionDto?>> GetConnectionAsync()
        {
            try
            {
                var connection = await _connectionRepo.GetActiveAsync();
                return OperationResult<GmailConnectionDto?>.Ok(connection?.MapToDto());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching Gmail connection");
                return OperationResult<GmailConnectionDto?>.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> CompleteConnectionAsync(string code)
        {
            if (string.IsNullOrWhiteSpace(code))
                return OperationResult.Fail("Missing authorization code.");

            try
            {
                var (email, refreshToken) = await _gmailClient.ExchangeCodeAsync(code);
                if (string.IsNullOrWhiteSpace(refreshToken))
                    return OperationResult.Fail("Google did not return a refresh token. Revoke access at myaccount.google.com/permissions and try again.");

                var existing = await _connectionRepo.GetActiveAsync();
                if (existing is not null)
                {
                    existing.Email = email;
                    existing.EncryptedRefreshToken = _protector.Protect(refreshToken);
                    existing.UpdatedAt = DateTime.UtcNow;
                    await _connectionRepo.UpdateAsync(existing);
                }
                else
                {
                    await _connectionRepo.AddAsync(new GmailConnection
                    {
                        Email = email,
                        EncryptedRefreshToken = _protector.Protect(refreshToken)
                    });
                }

                return OperationResult.Ok("Gmail connected successfully.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error completing Gmail OAuth connection");
                return OperationResult.Fail("Could not connect to Gmail. Check logs for details.");
            }
        }

        public async Task<OperationResult> DisconnectAsync()
        {
            try
            {
                var connection = await _connectionRepo.GetActiveAsync();
                if (connection is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                if (_tenantContext.TenantId.HasValue)
                    _scheduler.DisableAutoSync(_tenantContext.TenantId.Value);

                // Disconnecting goes ahead even if Google cannot be reached; the user can also revoke it there.
                try { await _gmailClient.RevokeAsync(_protector.Unprotect(connection.EncryptedRefreshToken)); }
                catch (Exception ex) { _logger.LogWarning(ex, "Could not revoke the Gmail permission"); }

                await _connectionRepo.DeleteAsync(connection.Id);
                return OperationResult.Ok(OperationMessages.Deleted);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error disconnecting Gmail");
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> SetAutoSyncAsync(bool enabled, int intervalMinutes)
        {
            if (enabled && intervalMinutes < 15)
                return OperationResult.Fail("Auto-sync interval must be at least 15 minutes.");

            try
            {
                var connection = await _connectionRepo.GetActiveAsync();
                if (connection is null)
                    return OperationResult.Fail("Connect a Gmail account first.");

                connection.AutoSyncEnabled = enabled;
                connection.SyncIntervalMinutes = intervalMinutes;
                connection.UpdatedAt = DateTime.UtcNow;
                await _connectionRepo.UpdateAsync(connection);

                if (!_tenantContext.TenantId.HasValue)
                    return OperationResult.Fail("Tenant is required.");

                if (enabled)
                    _scheduler.EnableAutoSync(_tenantContext.TenantId.Value, intervalMinutes);
                else
                    _scheduler.DisableAutoSync(_tenantContext.TenantId.Value);

                return OperationResult.Ok(OperationMessages.Updated);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating Gmail auto-sync setting");
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult<List<EmailImportRuleDto>>> GetRulesAsync()
        {
            try
            {
                var rules = await _ruleRepo.GetAllAsync();
                return OperationResult<List<EmailImportRuleDto>>.Ok(rules.Select(r => r.MapToDto()).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching email import rules");
                return OperationResult<List<EmailImportRuleDto>>.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> SaveRuleAsync(EmailImportRuleDto dto)
        {
            try
            {
                if (dto.Id > 0)
                {
                    var entity = await _ruleRepo.GetByIdAsync(dto.Id);
                    if (entity is null)
                        return OperationResult.Fail(OperationMessages.NotFound);

                    entity.UpdateEntity(dto);
                    await _ruleRepo.UpdateAsync(entity);
                    return OperationResult.Ok(OperationMessages.Updated);
                }

                await _ruleRepo.AddAsync(dto.MapToEntity());
                return OperationResult.Ok(OperationMessages.Created);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error saving email import rule");
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> DeleteRuleAsync(int id)
        {
            try
            {
                var entity = await _ruleRepo.GetByIdAsync(id);
                if (entity is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                await _ruleRepo.DeleteAsync(id);
                return OperationResult.Ok(OperationMessages.Deleted);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting email import rule {Id}", id);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult<int>> SyncNowAsync()
        {
            if (!_tenantContext.TenantId.HasValue)
                return OperationResult<int>.Fail("Tenant is required.");

            try
            {
                var connection = await _connectionRepo.GetActiveAsync();
                if (connection is null)
                    return OperationResult<int>.Fail("Connect a Gmail account first.");

                var found = await _syncEngine.SyncTenantAsync(_tenantContext.TenantId.Value);

                return OperationResult<int>.Ok(found, found == 0
                    ? "No new transaction emails found."
                    : $"{found} new email(s) found.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error running Gmail sync");
                return OperationResult<int>.Fail("Gmail sync failed. Check logs for details.");
            }
        }

        public async Task<OperationResult<List<EmailImportItemDto>>> GetPendingAsync()
        {
            try
            {
                var items = await _itemRepo.GetPendingAsync();
                return OperationResult<List<EmailImportItemDto>>.Ok(items.Select(i => i.MapToDto()).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching pending email import items");
                return OperationResult<List<EmailImportItemDto>>.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult<List<EmailReviewSuggestionDto>>> GetReviewSuggestionsAsync(IReadOnlyCollection<int> itemIds)
        {
            if (itemIds is null || itemIds.Count == 0)
                return OperationResult<List<EmailReviewSuggestionDto>>.Fail("No emails selected.");

            try
            {
                var idSet = itemIds.ToHashSet();
                var pending = await _itemRepo.GetPendingAsync();
                var items = pending.Where(i => idSet.Contains(i.Id)).ToList();

                var suggestions = new List<EmailReviewSuggestionDto>();

                foreach (var item in items)
                {
                    var parsed = item.MapToSuggestions();

                    if (parsed.Count > 0)
                    {
                        suggestions.Add(new EmailReviewSuggestionDto
                        {
                            EmailImportItemId = item.Id,
                            AiTrainingDataId = item.AiTrainingDataId ?? 0,
                            Items = parsed
                        });
                        continue;
                    }

                    // Legacy/corrupt ParsedJson — fall back to a fresh AI call (same input shape as the
                    // sync engine, so the cache can still hit). If it fails too, skip this email rather
                    // than blocking the whole batch — it stays Pending for a later retry.
                    var aiResult = await _textImportService.AnalyzeAsync(item.BuildAiInput());
                    if (!aiResult.Success || aiResult.Data is null || aiResult.Data.Items.Count == 0)
                    {
                        _logger.LogWarning("Email import item {Id} had no usable ParsedJson and AI fallback failed; skipped from review batch", item.Id);
                        continue;
                    }

                    suggestions.Add(new EmailReviewSuggestionDto
                    {
                        EmailImportItemId = item.Id,
                        AiTrainingDataId = aiResult.Data.AiTrainingDataId,
                        Items = aiResult.Data.Items
                    });
                }

                if (suggestions.Count == 0)
                    return OperationResult<List<EmailReviewSuggestionDto>>.Fail("Could not prepare any of the selected emails for review.");

                await SuggestAccountsAsync(suggestions, items);
                await SuggestCategoriesAsync(suggestions);
                return OperationResult<List<EmailReviewSuggestionDto>>.Ok(suggestions);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error preparing email review batch");
                return OperationResult<List<EmailReviewSuggestionDto>>.Fail(OperationMessages.UnexpectedError);
            }
        }

        // Done at review time, not at sync, so renaming an account or editing a rule also fixes pending emails.
        private async Task SuggestAccountsAsync(List<EmailReviewSuggestionDto> suggestions, List<EmailImportItem> items)
        {
            var accounts = (await _accountRepo.GetAllAsync()).Where(a => !a.IsHidden).ToList();
            var rules = (await _ruleRepo.GetAllAsync()).Where(r => r.IsActive).ToList();

            foreach (var review in suggestions)
            {
                var email = items.First(i => i.Id == review.EmailImportItemId);
                var ruleAccount = rules.FirstOrDefault(r => r.SenderPattern.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .Any(p => email.From.Contains(p, StringComparison.OrdinalIgnoreCase)))?.DefaultAccountId;

                foreach (var item in review.Items)
                    SuggestAccounts(item, email, ruleAccount, accounts);
            }
        }

        private static void SuggestAccounts(ParsedTransactionSuggestionDto item, EmailImportItem email, int? ruleAccountId, List<Account> accounts)
        {
            var isTransfer = item.Type == TransactionTypeEnum.Transfer;
            var destination = isTransfer ? AccountHintMatcher.ByHint(item.DestinationAccountHint, accounts) : null;
            var others = accounts.Where(a => a.Id != destination).ToList();

            var source = AccountHintMatcher.ByHint(item.AccountHint, others)
                ?? AccountHintMatcher.InText($"{email.Subject}\n{email.BodyText}", others)
                ?? others.FirstOrDefault(a => a.Id == ruleAccountId)?.Id;

            item.SuggestedAccountId = source;
            item.SuggestedDestinationAccountId = destination;
        }

        // The category this merchant was filed under most often in the last year.
        private async Task SuggestCategoriesAsync(List<EmailReviewSuggestionDto> suggestions)
        {
            var wanted = suggestions.SelectMany(s => s.Items)
                .Where(i => i.Type != TransactionTypeEnum.Transfer && !string.IsNullOrWhiteSpace(i.Merchant))
                .ToList();
            if (wanted.Count == 0) return;

            var history = await _transactionRepo.GetFilteredAsync(DateTime.UtcNow.AddDays(-365), null, [], [], skipSorting: true);
            foreach (var item in wanted)
            {
                var type = item.Type == TransactionTypeEnum.Income ? CategoryTypeEnum.Income : CategoryTypeEnum.Expense;
                item.SuggestedCategoryId = history
                    .Where(t => t.TransferPairId == null && t.Category?.Type == type
                        && !SystemCategoryCodes.IsNeutral(t.Category.SystemCategoryCode)
                        && t.Category.SystemCategoryCode != SystemCategoryCodes.GetUncategorizedCode(type == CategoryTypeEnum.Income)
                        && string.Equals(t.Merchant?.Name ?? t.Name, item.Merchant.Trim(), StringComparison.OrdinalIgnoreCase))
                    .GroupBy(t => t.CategoryId)
                    .OrderByDescending(g => g.Count()).ThenByDescending(g => g.Max(t => t.Date))
                    .Select(g => (int?)g.Key)
                    .FirstOrDefault();
            }
        }

        public async Task<OperationResult> MarkImportedAsync(int itemId)
        {
            try
            {
                var item = await _itemRepo.GetByIdAsync(itemId);
                if (item is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                item.Status = EmailImportStatus.Imported;
                item.UpdatedAt = DateTime.UtcNow;
                await _itemRepo.UpdateAsync(item);

                return OperationResult.Ok(OperationMessages.Updated);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error marking email import item {Id} as imported", itemId);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> DismissAsync(int itemId)
        {
            try
            {
                var item = await _itemRepo.GetByIdAsync(itemId);
                if (item is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                item.Status = EmailImportStatus.Dismissed;
                item.UpdatedAt = DateTime.UtcNow;
                await _itemRepo.UpdateAsync(item);

                return OperationResult.Ok(OperationMessages.Updated);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error dismissing email import item {Id}", itemId);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }
    }
}
