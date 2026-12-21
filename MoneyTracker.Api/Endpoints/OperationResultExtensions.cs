using MoneyTracker.Application.Common;

namespace MoneyTracker.Api.Endpoints;

public static class OperationResultExtensions
{
    public const string MessageHeader = "X-Operation-Message";

    // shortcut: every failure maps to 400 except the shared NotFound message; refine when services return typed errors.
    public static IResult ToHttp<T>(this OperationResult<T> result) =>
        result.Success ? WithMessage(Results.Ok(result.Data), result.Message) : Fail(result.Message);

    public static IResult ToHttp(this OperationResult result) =>
        result.Success ? WithMessage(Results.NoContent(), result.Message) : Fail(result.Message);

    public static IResult ToPdf(this OperationResult<byte[]> result, string fileName) =>
        result.Success ? Results.File(result.Data!, "application/pdf", fileName) : Fail(result.Message);

    private static IResult Fail(string message) =>
        message == OperationMessages.NotFound
            ? Results.Problem(message, statusCode: StatusCodes.Status404NotFound)
            : Results.Problem(message, statusCode: StatusCodes.Status400BadRequest);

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
