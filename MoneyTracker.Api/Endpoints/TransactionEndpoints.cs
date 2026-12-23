namespace MoneyTracker.Api.Endpoints;

public static class TransactionEndpoints
{
    public static IEndpointRouteBuilder MapTransactionEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/transactions").RequireAuthorization().WithTags("Transactions");

        g.MapGet("/", async (ITransactionService s) => (await s.GetAllAsync()).ToHttp()).Produces<List<TransactionDto>>();
        // POST because the filter holds lists (accounts, categories); query-string binding of complex types is not supported.
        g.MapPost("/search", async (TransactionFilterDto filter, ITransactionService s) => (await s.GetFilteredAsync(filter)).ToHttp()).Produces<TransactionSummaryDto>();
        g.MapGet("/{id:int}", async (int id, ITransactionService s) => (await s.GetByIdAsync(id)).ToHttp()).Produces<TransactionDto>();
        g.MapGet("/{id:int}/with-pair", async (int id, ITransactionService s) => (await s.GetByIdWithPairAsync(id)).ToHttp()).Produces<TransactionWithPairDto>();
        g.MapPost("/", async (TransactionDto dto, ITransactionService s, HttpContext http) =>
        {
            var result = await s.CreateAsync(dto);
            // The body stays as it was for existing clients; the new id travels in a header.
            if (result.Success) http.Response.Headers["X-Created-Id"] = dto.Id.ToString();
            return result.ToHttp();
        });
        g.MapPut("/{id:int}", async (int id, TransactionDto dto, ITransactionService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        });
        g.MapDelete("/{id:int}", async (int id, ITransactionService s) => (await s.DeleteAsync(id)).ToHttp());
        g.MapPost("/{id:int}/restore", async (int id, ITransactionService s) => (await s.RestoreAsync(id)).ToHttp());
        g.MapPost("/{id:int}/duplicate", async (int id, ITransactionService s) => (await s.DuplicateTransactionAsync(id)).ToHttp()).Produces<int>();

        g.MapPost("/transfers", async (CreateTransferDto dto, ITransactionService s) => (await s.CreateTransferAsync(dto)).ToHttp());
        g.MapPut("/transfers", async (UpdateTransferDto dto, ITransactionService s) => (await s.UpdateTransferAsync(dto)).ToHttp());
        g.MapDelete("/transfers/{transactionId:int}", async (int transactionId, ITransactionService s) => (await s.DeleteTransferAsync(transactionId)).ToHttp());
        g.MapGet("/transfers/match", async (int accountId, decimal amount, DateTime dateLocal, ITransactionService s) =>
            (await s.FindTransferMatchAsync(accountId, amount, dateLocal)).ToHttp()).Produces<TransactionDto>();

        g.MapGet("/by-category/{categoryId:int}", async (int categoryId, int year, int month, int? halfMonth, ITransactionService s) =>
            (await s.GetByCategoryForMonthAsync(categoryId, year, month, halfMonth ?? 0)).ToHttp()).Produces<List<TransactionDto>>();
        g.MapGet("/category-stats/{categoryId:int}", async (int categoryId, ITransactionService s) => (await s.GetCategoryStatsAsync(categoryId)).ToHttp()).Produces<CategoryStatsDto>();
        g.MapGet("/account-balance/{accountId:int}", async (int accountId, ITransactionService s) => (await s.GetAccountBalanceAsync(accountId)).ToHttp()).Produces<decimal>();
        return app;
    }
}
