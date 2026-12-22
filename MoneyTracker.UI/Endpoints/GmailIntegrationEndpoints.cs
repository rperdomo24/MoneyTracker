using MoneyTracker.ApiClient.Services;

namespace MoneyTracker.UI.Endpoints
{
    // Browser legs of the Gmail OAuth dance. The API signs the state and talks to Google; this host only redirects.
    public static class GmailIntegrationEndpoints
    {
        public static WebApplication MapGmailIntegrationEndpoints(this WebApplication app)
        {
            var group = app.MapGroup("/integrations/gmail").RequireAuthorization();

            group.MapGet("/connect", async (ApiEmailImportService emailImport) =>
            {
                var url = await emailImport.GetAuthorizationUrlAsync();
                return url.Success ? Results.Redirect(url.Data!) : Results.Redirect(BuildRedirect(false, url.Message));
            });

            group.MapGet("/callback", async (
                string? code,
                string? state,
                string? error,
                ApiEmailImportService emailImport) =>
            {
                if (!string.IsNullOrWhiteSpace(error))
                    return Results.Redirect(BuildRedirect(false, "Google sign-in was cancelled or denied."));

                if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(state))
                    return Results.Redirect(BuildRedirect(false, "Invalid or expired sign-in request. Please try again."));

                var result = await emailImport.ConnectAsync(code, state);
                return Results.Redirect(BuildRedirect(result.Success, result.Message));
            });

            return app;
        }

        private static string BuildRedirect(bool success, string message) =>
            $"/settings?emailImport={(success ? "connected" : "error")}&message={Uri.EscapeDataString(message)}#email-import";
    }
}
