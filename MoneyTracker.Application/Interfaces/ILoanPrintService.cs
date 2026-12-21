using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Loans;

namespace MoneyTracker.Application.Interfaces
{
    public interface ILoanPrintService
    {
        Task<OperationResult<byte[]>> GenerateReportAsync(IList<LoanDto> loans);
    }
}
