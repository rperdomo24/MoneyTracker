using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using MoneyTracker.Application.Common;
using MoneyTracker.Application.Interfaces;

namespace MoneyTracker.ApiClient;

// Thin HTTP layer that turns API responses back into OperationResult so UI code keeps using the Application contracts.
public class ApiHttpClient(HttpClient http, ICurrentUserService currentUser, ITenantContext tenant, ITokenService tokens, ILogger<ApiHttpClient> logger)
{
    public const string MessageHeader = "X-Operation-Message";
    public const string Unavailable = "The service is temporarily unavailable. Please try again.";
    public const string SessionExpired = "Your session has expired. Please sign in again.";

    // Must match the API's JSON setup: web defaults (camelCase) + enums as strings.
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    public Task<OperationResult<T>> GetAsync<T>(string url) => SendAsync<T>(HttpMethod.Get, url);

    public async Task<OperationResult<T>> SendAsync<T>(HttpMethod method, string url, object? body = null)
    {
        try
        {
            using var request = BuildRequest(method, url, JsonBody(body));
            return await ReadAsync<T>(request);
        }
        catch (Exception ex) when (IsTransport(ex))
        {
            logger.LogError(ex, "API call {Method} {Url} failed.", method, url);
            return OperationResult<T>.Fail(Unavailable);
        }
    }

    public async Task<OperationResult> SendAsync(HttpMethod method, string url, object? body = null)
    {
        var result = await SendAsync<object?>(method, url, body);
        return result.Success ? OperationResult.Ok(result.Message) : OperationResult.Fail(result.Message);
    }

    public async Task<OperationResult<T>> UploadAsync<T>(string url, string fileName, string? contentType, byte[] content, string field = "file")
    {
        try
        {
            var file = new ByteArrayContent(content);
            if (!string.IsNullOrEmpty(contentType)) file.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);
            using var form = new MultipartFormDataContent { { file, field, fileName } };
            using var request = BuildRequest(HttpMethod.Post, url, form);
            return await ReadAsync<T>(request);
        }
        catch (Exception ex) when (IsTransport(ex))
        {
            logger.LogError(ex, "API upload to {Url} failed.", url);
            return OperationResult<T>.Fail(Unavailable);
        }
    }

    // Builds "path?a=1&b=2" skipping null values; dates use ISO-8601 so the server parses them culture-independently.
    public static string Url(string path, params (string Key, object? Value)[] query)
    {
        var parts = query.Where(q => q.Value is not null)
            .Select(q => $"{q.Key}={Uri.EscapeDataString(Format(q.Value!))}");
        var qs = string.Join("&", parts);
        return qs.Length == 0 ? path : $"{path}?{qs}";
    }

    private static string Format(object value) => value switch
    {
        DateTime d => d.ToString("O", CultureInfo.InvariantCulture),
        DateOnly d => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        bool b => b ? "true" : "false",
        IFormattable f => f.ToString(null, CultureInfo.InvariantCulture),
        _ => value.ToString() ?? string.Empty
    };

    private HttpContent? JsonBody(object? body) => body is null ? null : JsonContent.Create(body, body.GetType(), options: Json);

    private HttpRequestMessage BuildRequest(HttpMethod method, string url, HttpContent? content)
    {
        var request = new HttpRequestMessage(method, url) { Content = content };
        // Internal trust: the UI already authenticated the user (cookie + OTP) and signs a short-lived token on their behalf.
        if (currentUser.UserId is { } userId && tenant.TenantId is { } tenantId)
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokens.CreateAccessToken(userId, tenantId, null).Token);
        return request;
    }

    private async Task<OperationResult<T>> ReadAsync<T>(HttpRequestMessage request)
    {
        using var response = await http.SendAsync(request);
        if (!response.IsSuccessStatusCode)
            return OperationResult<T>.Fail(await ReadErrorAsync(response));

        var message = response.Headers.TryGetValues(MessageHeader, out var values)
            ? Uri.UnescapeDataString(values.First())
            : string.Empty;

        var text = response.StatusCode == HttpStatusCode.NoContent ? string.Empty : await response.Content.ReadAsStringAsync();
        T? data = string.IsNullOrWhiteSpace(text) ? default : JsonSerializer.Deserialize<T>(text, Json);
        return OperationResult<T>.Ok(data!, message);
    }

    private static async Task<string> ReadErrorAsync(HttpResponseMessage response)
    {
        if (response.StatusCode == HttpStatusCode.Unauthorized) return SessionExpired;
        if (response.StatusCode == HttpStatusCode.TooManyRequests) return "Too many requests. Please wait a moment and try again.";

        try
        {
            var text = await response.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(text);
            foreach (var name in new[] { "detail", "title" })
                if (doc.RootElement.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(p.GetString()))
                    return p.GetString()!;
        }
        catch (JsonException) { }

        return response.StatusCode >= HttpStatusCode.InternalServerError ? Unavailable : "The request could not be completed.";
    }

    private static bool IsTransport(Exception ex) => ex is HttpRequestException or TaskCanceledException or JsonException;
}
