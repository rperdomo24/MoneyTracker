using MoneyTracker.Application.Common;
using MoneyTracker.Application.DTOs.Auth;

namespace MoneyTracker.Application.Interfaces
{
    public interface ITokenAuthService
    {
        Task<OperationResult<TokenLoginResultDto>> LoginAsync(string email, string password, RequestContextDto context, CancellationToken cancellationToken = default);
        Task<OperationResult<AuthTokensDto>> VerifyOtpAsync(string challengeToken, string code, RequestContextDto context, CancellationToken cancellationToken = default);
        Task<OperationResult<TokenLoginResultDto>> ResendOtpAsync(string challengeToken, RequestContextDto context, CancellationToken cancellationToken = default);
        Task<OperationResult<AuthTokensDto>> RefreshAsync(string refreshToken, RequestContextDto context, CancellationToken cancellationToken = default);
        Task<OperationResult> LogoutAsync(string refreshToken, RequestContextDto context, CancellationToken cancellationToken = default);
    }
}
