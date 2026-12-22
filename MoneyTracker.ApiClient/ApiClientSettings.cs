namespace MoneyTracker.ApiClient;

public class ApiClientSettings
{
    // Root of MoneyTracker.Api (e.g. http://moneytracker-api:8092), without the /api/v1 suffix.
    public string BaseUrl { get; set; } = "http://localhost:5055";
    public int TimeoutSeconds { get; set; } = 60;
}
