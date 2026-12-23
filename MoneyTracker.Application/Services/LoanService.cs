using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Loans;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Mappers;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Enums.Loans;
using MoneyTracker.Domain.Interfaces;

namespace MoneyTracker.Application.Services
{
    public class LoanService : ILoanService
    {
        private readonly ILoanRepository _repo;
        private readonly ILogger<LoanService> _logger;
        private readonly ITimeZoneService _timeZone;

        private readonly ITransactionRepository _transactions;

        public LoanService(ILoanRepository repo, ILogger<LoanService> logger, ITimeZoneService timeZone, ITransactionRepository transactions)
        {
            _transactions = transactions;
            _repo = repo;
            _logger = logger;
            _timeZone = timeZone;
        }

        private async Task<bool> IsForeignTransactionAsync(int? transactionId) =>
            transactionId is { } id && await _transactions.GetByIdAsync(id) is null;

        private DateTime LocalToday => _timeZone.GetLocalTimeInConfiguredTimeZone().Date;

        public async Task<OperationResult<List<LoanDto>>> GetAllAsync()
        {
            try
            {
                var loans = await _repo.GetAllAsync();
                return OperationResult<List<LoanDto>>.Ok(loans.Select(l => l.MapToDto(LocalToday)).ToList());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult<List<LoanDto>>.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult<LoanDto>> GetByIdAsync(int id)
        {
            try
            {
                var loan = await _repo.GetByIdAsync(id);
                if (loan is null)
                    return OperationResult<LoanDto>.Fail(OperationMessages.NotFound);

                return OperationResult<LoanDto>.Ok(loan.MapToDto(LocalToday));
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult<LoanDto>.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> CreateAsync(CreateLoanDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.ContactName))
                    return OperationResult.Fail("Contact name is required.");

                if (dto.PrincipalAmount <= 0)
                    return OperationResult.Fail("Amount must be greater than zero.");

                if (dto.InterestRate < 0)
                    return OperationResult.Fail("Interest rate cannot be negative.");

                if (dto.NumberOfInstallments is < 1)
                    return OperationResult.Fail("Number of installments must be at least 1.");

                if (dto.NumberOfInstallments is > 0 && dto.FirstPaymentDate is null)
                    return OperationResult.Fail("First payment date is required when installments are set.");

                var entity = dto.MapToEntity();
                ApplyRepaymentPlan(entity);
                await _repo.AddAsync(entity);

                if (entity.NumberOfInstallments is > 0)
                {
                    var installments = LoanMapper.GenerateInstallments(entity);
                    if (installments.Any())
                        await _repo.AddInstallmentsAsync(installments);
                }

                return OperationResult.Ok(OperationMessages.Created);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> UpdateAsync(LoanDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.ContactName))
                    return OperationResult.Fail("Contact name is required.");

                if (dto.PrincipalAmount <= 0)
                    return OperationResult.Fail("Amount must be greater than zero.");

                if (dto.InterestRate < 0)
                    return OperationResult.Fail("Interest rate cannot be negative.");

                var entity = await _repo.GetByIdAsync(dto.Id);
                if (entity is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                var installmentsChanged =
                    entity.NumberOfInstallments != dto.NumberOfInstallments ||
                    entity.FirstPaymentDate != dto.FirstPaymentDate ||
                    entity.PaymentFrequency != dto.PaymentFrequency ||
                    entity.PrincipalAmount != dto.PrincipalAmount ||
                    entity.InterestRate != dto.InterestRate;

                var planned = dto.FirstPaymentDate is null ? 0 : dto.NumberOfInstallments ?? 0;
                if (installmentsChanged && planned < entity.Installments.Count)
                    return OperationResult.Fail(InstallmentsCannotBeRemoved);

                entity.UpdateEntity(dto);
                ApplyRepaymentPlan(entity);
                var added = installmentsChanged ? RebuildInPlace(entity) : new List<LoanInstallment>();
                await _repo.UpdateAsync(entity);
                if (added.Count > 0)
                    await _repo.AddInstallmentsAsync(added);

                return OperationResult.Ok(OperationMessages.Updated);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        private const string InstallmentsCannotBeRemoved = "Installments cannot be removed. Keep at least the current number.";

        // Installments are never deleted: existing rows are rewritten and only the missing ones are returned to be added.
        private static List<LoanInstallment> RebuildInPlace(Loan loan)
        {
            var added = new List<LoanInstallment>();
            foreach (var plan in LoanMapper.GenerateInstallments(loan))
            {
                var row = loan.Installments.FirstOrDefault(i => i.InstallmentNumber == plan.InstallmentNumber);
                if (row is null)
                {
                    added.Add(plan);
                    continue;
                }
                row.DueDate = plan.DueDate;
                row.ExpectedAmount = plan.ExpectedAmount;
                row.UpdatedAt = plan.UpdatedAt;
            }
            return added;
        }

        /// <summary>
        /// Keeps repayment fields consistent: with installments, DueDate is the last installment date;
        /// without them, all installment fields are cleared.
        /// </summary>
        private static void ApplyRepaymentPlan(Loan entity)
        {
            if (entity.NumberOfInstallments is > 0 && entity.FirstPaymentDate is not null)
            {
                var last = LoanMapper.GenerateInstallments(entity).LastOrDefault();
                if (last is not null)
                    entity.DueDate = last.DueDate;
                return;
            }

            entity.NumberOfInstallments = null;
            entity.FirstPaymentDate = null;
            entity.PaymentFrequency = null;
        }

        public async Task<OperationResult> DeleteAsync(int id)
        {
            try
            {
                var entity = await _repo.GetByIdAsync(id);
                if (entity is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                await _repo.SoftDeleteAsync(id);
                return OperationResult.Ok(OperationMessages.Deleted);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> AddPaymentAsync(AddLoanPaymentDto dto)
        {
            try
            {
                if (dto.Amount <= 0)
                    return OperationResult.Fail("Payment amount must be greater than zero.");

                var loan = await _repo.GetByIdAsync(dto.LoanId);
                if (loan is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                if (loan.Status != LoanStatus.Active)
                    return OperationResult.Fail("Cannot add payments to a closed loan.");

                if (await IsForeignTransactionAsync(dto.TransactionId))
                    return OperationResult.Fail(OperationMessages.NotFound);

                var payment = new LoanPayment
                {
                    LoanId = dto.LoanId,
                    TransactionId = dto.TransactionId,
                    Amount = dto.Amount,
                    Date = DateTime.SpecifyKind(dto.Date, DateTimeKind.Utc),
                    Notes = dto.Notes?.Trim(),
                    CreatedAt = DateTime.UtcNow
                };

                await _repo.AddPaymentAsync(payment);
                return OperationResult.Ok(OperationMessages.Created);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> UpdatePaymentAsync(UpdateLoanPaymentDto dto)
        {
            try
            {
                if (dto.Amount <= 0)
                    return OperationResult.Fail("Payment amount must be greater than zero.");

                var payment = await _repo.GetPaymentByIdAsync(dto.Id);
                if (payment is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                if (dto.TransactionId != payment.TransactionId && await IsForeignTransactionAsync(dto.TransactionId))
                    return OperationResult.Fail(OperationMessages.NotFound);

                payment.TransactionId = dto.TransactionId;
                payment.Amount = dto.Amount;
                payment.Date = DateTime.SpecifyKind(dto.Date, DateTimeKind.Utc);
                payment.Notes = dto.Notes?.Trim();

                await _repo.UpdatePaymentAsync(payment);
                return OperationResult.Ok(OperationMessages.Updated);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> DeletePaymentAsync(int paymentId)
        {
            try
            {
                var payment = await _repo.GetPaymentByIdAsync(paymentId);
                if (payment is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                await _repo.DeletePaymentAsync(paymentId);
                return OperationResult.Ok(OperationMessages.Deleted);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        // Undo of DeletePaymentAsync.
        public async Task<OperationResult> RestorePaymentAsync(int paymentId)
        {
            try
            {
                return await _repo.RestorePaymentAsync(paymentId)
                    ? OperationResult.Ok(OperationMessages.Restored)
                    : OperationResult.Fail(OperationMessages.NotFound);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult<LoanPaymentDto?>> GetPaymentByTransactionIdAsync(int transactionId)
        {
            try
            {
                var payment = await _repo.GetPaymentByTransactionIdAsync(transactionId);
                return OperationResult<LoanPaymentDto?>.Ok(payment?.MapToDto());
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult<LoanPaymentDto?>.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> MarkPaidOffAsync(int id)
        {
            try
            {
                var entity = await _repo.GetByIdAsync(id);
                if (entity is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                entity.Status = LoanStatus.PaidOff;
                entity.UpdatedAt = DateTime.UtcNow;
                await _repo.UpdateAsync(entity);
                return OperationResult.Ok("Loan marked as paid off.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> ForgiveAsync(int id, string? reason)
        {
            try
            {
                var entity = await _repo.GetByIdAsync(id);
                if (entity is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                if (entity.Status != LoanStatus.Active)
                    return OperationResult.Fail("Only active loans can be forgiven.");

                entity.Status = LoanStatus.Forgiven;
                entity.UpdatedAt = DateTime.UtcNow;

                if (!string.IsNullOrWhiteSpace(reason))
                {
                    var line = $"Forgiven on {DateTime.UtcNow:yyyy-MM-dd}: {reason.Trim()}";
                    entity.Notes = string.IsNullOrWhiteSpace(entity.Notes)
                        ? line
                        : $"{entity.Notes}{Environment.NewLine}{line}";
                }

                await _repo.UpdateAsync(entity);
                return OperationResult.Ok("Loan forgiven.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> ReopenAsync(int id)
        {
            try
            {
                var entity = await _repo.GetByIdAsync(id);
                if (entity is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                if (entity.Status == LoanStatus.Active)
                    return OperationResult.Fail("Loan is already active.");

                entity.Status = LoanStatus.Active;
                entity.UpdatedAt = DateTime.UtcNow;
                await _repo.UpdateAsync(entity);
                return OperationResult.Ok("Loan reopened.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> RegenerateInstallmentsAsync(int loanId)
        {
            try
            {
                var loan = await _repo.GetByIdAsync(loanId);
                if (loan is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                if (loan.NumberOfInstallments is not > 0 || loan.FirstPaymentDate is null)
                    return OperationResult.Fail("Loan has no installment plan configured.");

                if (loan.NumberOfInstallments < loan.Installments.Count)
                    return OperationResult.Fail(InstallmentsCannotBeRemoved);

                var added = RebuildInPlace(loan);
                await _repo.UpdateAsync(loan);
                if (added.Count > 0)
                    await _repo.AddInstallmentsAsync(added);

                return OperationResult.Ok("Installments regenerated.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }

        public async Task<OperationResult> UpdateInstallmentAsync(LoanInstallmentDto dto)
        {
            try
            {
                if (dto.ExpectedAmount <= 0)
                    return OperationResult.Fail("Expected amount must be greater than zero.");

                var entity = await _repo.GetInstallmentByIdAsync(dto.Id);
                if (entity is null)
                    return OperationResult.Fail(OperationMessages.NotFound);

                entity.ExpectedAmount = dto.ExpectedAmount;
                entity.DueDate = DateTime.SpecifyKind(dto.DueDate, DateTimeKind.Utc);
                entity.Notes = dto.Notes?.Trim();
                entity.UpdatedAt = DateTime.UtcNow;

                await _repo.UpdateInstallmentAsync(entity);
                return OperationResult.Ok(OperationMessages.Updated);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, OperationMessages.UnexpectedError);
                return OperationResult.Fail(OperationMessages.UnexpectedError);
            }
        }
    }
}
