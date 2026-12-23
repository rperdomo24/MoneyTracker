using MoneyTracker.Application.Common;

namespace MoneyTracker.Api.Endpoints;

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);
public record DisplayNameRequest(string? DisplayName);
public record TwoFactorRequest(bool Enabled);
public record NearLimitRequest(int Percent);

public static class ProfileEndpoints
{
    public static IEndpointRouteBuilder MapProfileEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/profile").RequireAuthorization().WithTags("Profile");

        g.MapGet("/", async (IUserProfileService s, IFeatureService features) =>
        {
            var profile = await s.GetCurrentProfileAsync();
            if (profile.Success && (await features.GetMineAsync()).Data is { } mine)
            {
                profile.Data!.Features = mine.Features;
                profile.Data.CanManageFeatures = mine.Role == AppRoles.Admin;
            }
            return profile.ToHttp();
        });
        g.MapPut("/display-name", async (DisplayNameRequest r, IUserProfileService s) => (await s.UpdateDisplayNameAsync(r.DisplayName)).ToHttp());
        g.MapPut("/two-factor", async (TwoFactorRequest r, IUserProfileService s) => (await s.UpdateTwoFactorPreferenceAsync(r.Enabled)).ToHttp());
        g.MapPut("/near-limit", async (NearLimitRequest r, IUserProfileService s) => (await s.UpdateNearLimitAsync(r.Percent)).ToHttp());
        g.MapPut("/password", async (ChangePasswordRequest r, IUserProfileService s) => (await s.ChangePasswordAsync(r.CurrentPassword, r.NewPassword)).ToHttp());
        // Bearer tokens are not sent by browsers automatically, so CSRF antiforgery does not apply to this API.
        g.MapPut("/avatar", async (IFormFile file, IUserProfileService s) =>
        {
            await using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            return (await s.UpdateAvatarAsync(file.ContentType, ms.ToArray())).ToHttp();
        }).DisableAntiforgery();
        g.MapDelete("/avatar", async (IUserProfileService s) => (await s.RemoveAvatarAsync()).ToHttp());
        return app;
    }

    public static IEndpointRouteBuilder MapAttachmentEndpoints(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/transactions/{transactionId:int}/attachments").RequireAuthorization().WithTags("Attachments");

        // List returns metadata only; content is fetched separately so lists stay light.
        g.MapGet("/", async (int transactionId, bool? includeContent, ITransactionAttachmentService s) =>
        {
            var r = await s.GetByTransactionIdAsync(transactionId);
            return r.Success && includeContent != true
                ? Results.Ok(r.Data!.Select(a => new { a.Id, a.TransactionId, a.FileName, a.ContentType, a.FileSize, a.UploadedDate }))
                : r.ToHttp();
        });
        g.MapGet("/{attachmentId:int}/content", async (int transactionId, int attachmentId, ITransactionAttachmentService s) =>
        {
            var r = await s.GetByTransactionIdAsync(transactionId);
            var a = r.Data?.FirstOrDefault(x => x.Id == attachmentId);
            return !r.Success ? r.ToHttp()
                : a is null ? Results.NotFound()
                : Results.File(a.FileContent, a.ContentType ?? "application/octet-stream", a.FileName);
        });
        g.MapPost("/", async (int transactionId, IFormFile file, ITransactionAttachmentService s) =>
        {
            await using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            var r = await s.AddAsync(transactionId, file.FileName, file.ContentType, ms.ToArray());
            return r.Success ? Results.Ok(new { r.Data!.Id, r.Data.FileName, r.Data.ContentType, r.Data.FileSize }) : r.ToHttp();
        }).DisableAntiforgery();
        g.MapDelete("/{attachmentId:int}", async (int attachmentId, ITransactionAttachmentService s) => (await s.DeleteAsync(attachmentId)).ToHttp());
        // The attachment id is globally unique; clients that only hold the id (no transaction id) use this route.
        app.MapDelete("/api/v1/attachments/{attachmentId:int}", async (int attachmentId, ITransactionAttachmentService s) => (await s.DeleteAsync(attachmentId)).ToHttp())
            .RequireAuthorization().WithTags("Attachments");
        return app;
    }
}
