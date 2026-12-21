using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Transactions;

namespace MoneyTracker.Application.Interfaces
{
    public interface ITransactionPrintService
    {
        Task<OperationResult<byte[]>> GenerateReportAsync(IList<TransactionDto> transactions, string title);
    }
}
