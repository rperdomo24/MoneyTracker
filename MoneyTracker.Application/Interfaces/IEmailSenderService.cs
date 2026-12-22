using MoneyTracker.Application.Common;

namespace MoneyTracker.Application.Interfaces
{
    public interface IEmailSenderService
    {
        OperationResult ValidateConfiguration();

        /// <summary>Sends one multipart/alternative message: plain text plus HTML.</summary>
        Task<OperationResult> SendAsync(string toEmail, RenderedEmail email, CancellationToken cancellationToken = default);
    }
}
