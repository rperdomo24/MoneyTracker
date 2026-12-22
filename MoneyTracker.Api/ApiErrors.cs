using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Constants;
using MoneyTracker.Application.Interfaces;

namespace MoneyTracker.Api;

/// <summary>Every error leaves as ProblemDetails with a "detail" line and a traceId, including the ones with no handler.</summary>
public static class ApiErrors
{
    public static void UseApiErrors(this WebApplication app)
    {
        app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
        {
            var ex = context.Features.Get<IExceptionHandlerFeature>()?.Error;
            var (status, detail) = ex switch
            {
                UnauthorizedAccessException => (StatusCodes.Status403Forbidden, "Access denied."),
                BadHttpRequestException bad => (bad.StatusCode, "Invalid request."),
                _ => (StatusCodes.Status500InternalServerError, OperationMessages.UnexpectedError)
            };
            if (ex is not null && status != StatusCodes.Status400BadRequest)
                await context.RequestServices.GetRequiredService<IErrorLogService>()
                    .LogExceptionAsync(ex, "Unhandled API exception.", cancellationToken: context.RequestAborted);
            await Write(context, status, detail);
        }));

        // Bare statuses (401 from JWT, 404 route, 429 limiter) get the same shape.
        app.UseStatusCodePages(status => Write(status.HttpContext, status.HttpContext.Response.StatusCode, status.HttpContext.Response.StatusCode switch
        {
            StatusCodes.Status401Unauthorized => ServiceMessages.SessionExpired,
            StatusCodes.Status403Forbidden => "Access denied.",
            StatusCodes.Status404NotFound => OperationMessages.NotFound,
            StatusCodes.Status429TooManyRequests => "Too many requests. Try again in a minute.",
            _ => "Invalid request."
        }));
    }

    private static Task Write(HttpContext context, int status, string detail)
    {
        context.Response.StatusCode = status;
        var problem = new ProblemDetails { Status = status, Detail = detail };
        problem.Extensions["traceId"] = context.TraceIdentifier;
        return Results.Problem(problem).ExecuteAsync(context);
    }
}
