namespace MoneyTracker.Api.Endpoints;

public static class MerchantEndpoints
{
    public static IEndpointRouteBuilder MapMerchantEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/merchants").RequireAuthorization().WithTags("Merchants");

        g.MapGet("/", async (IMerchantService s) => (await s.GetAllAsync()).ToHttp()).Produces<List<MerchantDto>>();
        g.MapGet("/{id:int}", async (int id, IMerchantService s) => (await s.GetByIdAsync(id)).ToHttp()).Produces<MerchantDto>();
        g.MapPost("/", async (MerchantDto dto, IMerchantService s) => (await s.CreateAsync(dto)).ToHttp());
        g.MapPut("/{id:int}", async (int id, MerchantDto dto, IMerchantService s) =>
        {
            dto.Id = id;
            return (await s.UpdateAsync(dto)).ToHttp();
        });
        g.MapPut("/{id:int}/hidden", async (int id, HiddenRequest r, IMerchantService s) => (await s.SetHiddenAsync(id, r.IsHidden)).ToHttp());
        g.MapDelete("/{id:int}", async (int id, IMerchantService s) => (await s.DeleteAsync(id)).ToHttp());
        return app;
    }
}
