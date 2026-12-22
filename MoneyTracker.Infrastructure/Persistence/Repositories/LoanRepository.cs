using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using MoneyTracker.Domain.Enums.Loans;
using MoneyTracker.Domain.Entities;
using MoneyTracker.Domain.Interfaces;

namespace MoneyTracker.Infrastructure.Persistence.Repositories
{
    public class LoanRepository : ILoanRepository
    {
        private readonly MoneyTrackerDbContext _context;
        private readonly ILogger<LoanRepository> _logger;

        public LoanRepository(MoneyTrackerDbContext context, ILogger<LoanRepository> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<List<Loan>> GetAllAsync()
        {
            try
            {
                return await _context.Loans
                    .AsNoTracking()
                    .Include(l => l.Payments)
                        .ThenInclude(p => p.Transaction)
                            .ThenInclude(t => t!.Account)
                    .Include(l => l.Installments)
                    .Where(l => !l.IsDeleted)
                    .OrderByDescending(l => l.CreatedAt)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting all loans.");
                return new();
            }
        }

        public async Task<Loan?> GetByIdAsync(int id)
        {
            try
            {
                return await _context.Loans
                    .Include(l => l.Payments)
                        .ThenInclude(p => p.Transaction)
                            .ThenInclude(t => t!.Account)
                    .Include(l => l.Installments)
                    .FirstOrDefaultAsync(l => l.Id == id && !l.IsDeleted);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting loan by ID {Id}.", id);
                return null;
            }
        }

        public async Task AddAsync(Loan loan)
        {
            try
            {
                _context.Loans.Add(loan);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error adding loan.");
                throw;
            }
        }

        public async Task UpdateAsync(Loan loan)
        {
            try
            {
                _context.Loans.Update(loan);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating loan.");
                throw;
            }
        }

        public async Task SoftDeleteAsync(int id)
        {
            try
            {
                var entity = await _context.Loans.FindAsync(id);
                if (entity is null) return;

                entity.IsDeleted = true;
                entity.DeletedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error soft-deleting loan with ID {Id}.", id);
                throw;
            }
        }

        public async Task AddPaymentAsync(LoanPayment payment)
        {
            try
            {
                _context.LoanPayments.Add(payment);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error adding loan payment.");
                throw;
            }
        }

        public async Task<LoanPayment?> GetPaymentByIdAsync(int paymentId)
        {
            try
            {
                return await _context.LoanPayments.FirstOrDefaultAsync(p => p.Id == paymentId);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting loan payment by ID {Id}.", paymentId);
                return null;
            }
        }

        public async Task<LoanPayment?> GetPaymentByTransactionIdAsync(int transactionId)
        {
            try
            {
                return await _context.LoanPayments
                    .AsNoTracking()
                    .Include(p => p.Loan)
                    .FirstOrDefaultAsync(p => p.TransactionId == transactionId);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting loan payment by transaction ID {Id}.", transactionId);
                throw;
            }
        }

        public async Task DeletePaymentsByTransactionIdAsync(int transactionId)
        {
            try
            {
                var payments = await _context.LoanPayments
                    .Where(p => p.TransactionId == transactionId)
                    .ToListAsync();
                if (payments.Count == 0) return;

                var nowUtc = DateTime.UtcNow;
                foreach (var payment in payments)
                {
                    payment.IsDeleted = true;
                    payment.DeletedAt = nowUtc;
                    payment.DeletedWithTransaction = true;
                }
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting loan payments for transaction ID {Id}.", transactionId);
                throw;
            }
        }

        public async Task RestorePaymentsByTransactionIdAsync(int transactionId)
        {
            try
            {
                var payments = await _context.LoanPayments.IgnoreQueryFilters()
                    .Where(p => p.TransactionId == transactionId && p.IsDeleted && p.DeletedWithTransaction && _context.Loans.Any(l => l.Id == p.LoanId))
                    .ToListAsync();
                foreach (var payment in payments)
                {
                    payment.IsDeleted = false;
                    payment.DeletedAt = null;
                    payment.DeletedWithTransaction = false;
                }
                if (payments.Count > 0) await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error restoring loan payments for transaction ID {Id}.", transactionId);
                throw;
            }
        }

        public async Task<bool> RestorePaymentAsync(int paymentId)
        {
            try
            {
                // The filter hides deleted rows, so it is bypassed; the loan lookup keeps the tenant check (Loan has its own filter).
                var payment = await _context.LoanPayments.IgnoreQueryFilters()
                    .FirstOrDefaultAsync(p => p.Id == paymentId && p.IsDeleted && _context.Loans.Any(l => l.Id == p.LoanId && l.Status == LoanStatus.Active));
                if (payment is null) return false;

                payment.IsDeleted = false;
                payment.DeletedAt = null;
                await _context.SaveChangesAsync();
                return true;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error restoring loan payment with ID {Id}.", paymentId);
                throw;
            }
        }

        public async Task UpdatePaymentAsync(LoanPayment payment)
        {
            try
            {
                _context.LoanPayments.Update(payment);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating loan payment with ID {Id}.", payment.Id);
                throw;
            }
        }

        public async Task DeletePaymentAsync(int paymentId)
        {
            try
            {
                var entity = await _context.LoanPayments.FirstOrDefaultAsync(p => p.Id == paymentId);
                if (entity is null) return;

                entity.IsDeleted = true;
                entity.DeletedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting loan payment with ID {Id}.", paymentId);
                throw;
            }
        }

        public async Task AddInstallmentsAsync(IEnumerable<LoanInstallment> installments)
        {
            try
            {
                _context.LoanInstallments.AddRange(installments);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error adding loan installments.");
                throw;
            }
        }

        public async Task UpdateInstallmentAsync(LoanInstallment installment)
        {
            try
            {
                _context.LoanInstallments.Update(installment);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating loan installment.");
                throw;
            }
        }

        public async Task DeleteInstallmentsByLoanAsync(int loanId)
        {
            try
            {
                var existing = await _context.LoanInstallments
                    .Where(i => i.LoanId == loanId)
                    .ToListAsync();
                _context.LoanInstallments.RemoveRange(existing);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error deleting installments for loan {LoanId}.", loanId);
                throw;
            }
        }

        public async Task<LoanInstallment?> GetInstallmentByIdAsync(int installmentId)
        {
            try
            {
                return await _context.LoanInstallments.FirstOrDefaultAsync(i => i.Id == installmentId);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error getting installment by ID {Id}.", installmentId);
                return null;
            }
        }
    }
}
