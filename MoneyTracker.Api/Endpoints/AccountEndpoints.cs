using MoneyTracker.Domain.Enums.Account;

namespace MoneyTracker.Api.Endpoints;

public record CreateAccountWithBalanceRequest(AccountDto Account, decimal InitialBalance);
public record AdjustBalanceRequest(decimal NewBalance, string? Reason);

public static class AccountEndpoints
{
    public static IEndpointRouteBuilder MapAccountEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/accounts").RequireAuthorization().WithTags("Accounts");

        group.MapGet("/", async (IAccountService s) => (await s.GetAccountsWithBalancesAsync()).ToHttp()).Produces<List<AccountDto>>();
        group.MapGet("/basic", async (IAccountService s) => (await s.GetAllAsync()).ToHttp()).Produces<List<AccountDto>>();
        group.MapGet("/{id:int}", async (int id, IAccountService s) => (await s.GetByIdAsync(id)).ToHttp()).Produces<AccountDto>();
        group.MapGet("/{id:int}/history", async (int id, int? days, IAccountService s) => (await s.GetHistoryAsync(id, days ?? 30)).ToHttp()).Produces<AccountHistoryDto>();
        group.MapGet("/usage", async (int? days, IAccountService s) => (await s.GetUsageAsync(days ?? 90)).ToHttp()).Produces<Dictionary<int, int>>();
        group.MapGet("/exists-by-type/{type}", async (AccountType type, IAccountService s) => (await s.HasAccountByType(type)).ToHttp());
        group.MapPost("/", async (AccountDto dto, IAccountService s) => (await s.CreateAsync(dto)).ToHttp()).Validate<AccountDto>();
        group.MapPost("/with-initial-balance", async (CreateAccountWithBalanceRequest r, IAccountService s) =>
            (await s.CreateWithInitialBalanceAsync(r.Account, r.InitialBalance)).ToHttp());
        group.MapPut("/{id:int}", async (int id, AccountDto dto, IAccountService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        }).Validate<AccountDto>(e => e.PropertyName != nameof(AccountDto.CurrentBalance));
        group.MapDelete("/{id:int}", async (int id, IAccountService s) => (await s.DeleteAsync(id)).ToHttp());
        group.MapPost("/{id:int}/adjust-balance", async (int id, AdjustBalanceRequest r, IAccountService s) =>
            (await s.AdjustBalanceAsync(id, r.NewBalance, r.Reason ?? string.Empty)).ToHttp());
        group.MapPost("/{id:int}/sync-balance", async (int id, IAccountService s) => (await s.SyncBalanceAsync(id)).ToHttp());
        group.MapPost("/sync-balances", async (IAccountService s) => (await s.SyncAllBalancesAsync()).ToHttp()).Produces<int>();
        group.MapPost("/{id:int}/toggle-net-worth", async (int id, IAccountService s) => (await s.ToggleNetWorthAsync(id)).ToHttp());

        return app;
    }
}
