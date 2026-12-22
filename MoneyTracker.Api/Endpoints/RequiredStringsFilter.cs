namespace MoneyTracker.Api.Endpoints;

// JSON deserialization leaves missing string members null; reject them up front instead of throwing deeper (500 + log noise).
public static class RequiredStringsFilter
{
    public static TBuilder RequireNonBlankStrings<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder =>
        builder.AddEndpointFilter(async (ctx, next) =>
        {
            foreach (var arg in ctx.Arguments)
            {
                if (arg is null || arg is HttpContext || arg.GetType().Namespace != typeof(RequiredStringsFilter).Namespace) continue;
                if (arg.GetType().GetProperties().Any(p => p.PropertyType == typeof(string) && string.IsNullOrWhiteSpace((string?)p.GetValue(arg))))
                    return Results.Problem("Required fields are missing.", statusCode: StatusCodes.Status400BadRequest);
            }
            return await next(ctx);
        });
}
