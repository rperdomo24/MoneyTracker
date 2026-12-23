using MoneyTracker.Application.Common;

namespace MoneyTracker.Api.Endpoints;

public static class OperationResultExtensions
{
    public const string MessageHeader = "X-Operation-Message";

    // shortcut: the status comes from the message text; give OperationResult an error type if this list keeps growing.
    public static IResult ToHttp<T>(this OperationResult<T> result) =>
        result.Success ? WithMessage(Results.Ok(result.Data), result.Message) : Fail(result.Message);

    public static IResult ToHttp(this OperationResult result) =>
        result.Success ? WithMessage(Results.NoContent(), result.Message) : Fail(result.Message);

    public static IResult ToPdf(this OperationResult<byte[]> result, string fileName) =>
        result.Success ? Results.File(result.Data!, "application/pdf", fileName) : Fail(result.Message);

    public static int StatusFor(string message) => message switch
    {
        OperationMessages.UnexpectedError => StatusCodes.Status500InternalServerError,
        OperationMessages.NotFound or OperationMessages.TransferSourceNotFound or OperationMessages.TransferDestinationNotFound
            or OperationMessages.TransferPairNotFound or "Attachment not found" or "Invitation was not found." or "User not found."
            => StatusCodes.Status404NotFound,
        OperationMessages.DuplicateName => StatusCodes.Status409Conflict,
        OperationMessages.FeatureAdminOnly => StatusCodes.Status403Forbidden,
        _ => StatusCodes.Status400BadRequest
    };

    private static IResult Fail(string message) => Results.Problem(message, statusCode: StatusFor(message));

    // Success messages (shown as snackbars by clients) travel in a header so the body stays the bare DTO.
    private static IResult WithMessage(IResult inner, string message) =>
        string.IsNullOrEmpty(message) ? inner : new MessageResult(inner, message);

    private sealed class MessageResult(IResult inner, string message) : IResult
    {
        public Task ExecuteAsync(HttpContext httpContext)
        {
            httpContext.Response.Headers[MessageHeader] = Uri.EscapeDataString(message);
            return inner.ExecuteAsync(httpContext);
        }
    }
}
