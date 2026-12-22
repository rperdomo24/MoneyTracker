using FluentValidation;
using FluentValidation.Results;

namespace MoneyTracker.Api.Endpoints;

public static class ValidationFilter
{
    /// <summary>Runs the registered validator on the body of type <typeparamref name="T"/> before the handler.</summary>
    public static RouteHandlerBuilder Validate<T>(this RouteHandlerBuilder builder, Func<ValidationFailure, bool>? counts = null) =>
        builder.AddEndpointFilter(async (ctx, next) =>
        {
            foreach (var body in ctx.Arguments.OfType<T>())
            {
                var result = await ctx.HttpContext.RequestServices.GetRequiredService<IValidator<T>>().ValidateAsync(body);
                var errors = result.Errors.Where(counts ?? (_ => true)).ToList();
                if (errors.Count > 0) return ValidationProblem(errors);
            }
            return await next(ctx);
        });

    /// <summary>One shape for validation errors: "detail" for clients that show a line, "errors" by field.</summary>
    public static IResult ValidationProblem(IEnumerable<ValidationFailure> failures)
    {
        var list = failures.ToList();
        return Results.ValidationProblem(
            list.GroupBy(e => e.PropertyName).ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray()),
            detail: string.Join(" ", list.Select(e => e.ErrorMessage).Distinct()));
    }
}
