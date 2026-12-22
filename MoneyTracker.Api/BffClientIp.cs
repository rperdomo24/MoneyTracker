using System.Net;
using System.Security.Cryptography;
using System.Text;

namespace MoneyTracker.Api;

/// <summary>
/// The web app calls the API from Cloudflare, so the connection address is Cloudflare's. When it proves it is our own
/// front end (shared key), the client address it reports is used for rate limits and audit.
/// </summary>
public static class BffClientIp
{
    public const string KeyHeader = "x-mt-proxy-key";
    public const string IpHeader = "x-mt-client-ip";

    public static IApplicationBuilder UseBffClientIp(this IApplicationBuilder app, string? sharedKey)
    {
        if (string.IsNullOrWhiteSpace(sharedKey)) return app;
        var expected = SHA256.HashData(Encoding.UTF8.GetBytes(sharedKey));
        return app.Use((context, next) =>
        {
            var given = SHA256.HashData(Encoding.UTF8.GetBytes(context.Request.Headers[KeyHeader].ToString()));
            if (CryptographicOperations.FixedTimeEquals(given, expected) && IPAddress.TryParse(context.Request.Headers[IpHeader].ToString(), out var ip))
                context.Connection.RemoteIpAddress = ip;
            return next();
        });
    }
}
