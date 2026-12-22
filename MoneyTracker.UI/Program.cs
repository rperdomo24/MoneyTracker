using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Components.Server.ProtectedBrowserStorage;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.HttpOverrides;
using MoneyTracker.ApiClient;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.UI.Components;
using MoneyTracker.UI.Endpoints;
using MoneyTracker.UI.Services.Auth;
using MoneyTracker.UI.Services.Branding;
using MoneyTracker.UI.Services.Components.Drawer;
using MoneyTracker.UI.Services.Filters;
using MoneyTracker.UI.Services.Filters.Interface;
using MoneyTracker.UI.Services.User;
using MoneyTracker.UI.Utility.Settings;
using ApexCharts;
using MudBlazor;
using MudBlazor.Services;
using Serilog;
using System.Globalization;

namespace MoneyTracker.UI
{
    // Presentation host only: no database, no domain logic. Every data operation goes through MoneyTracker.Api.
    public class Program
    {
        public static void Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            builder.Services.AddMudServices(config =>
            {
                config.SnackbarConfiguration.PositionClass = Defaults.Classes.Position.BottomRight;
                config.SnackbarConfiguration.HideTransitionDuration = 500;
                config.SnackbarConfiguration.ShowTransitionDuration = 500;
            });
            builder.Services.AddApexCharts();

            var dataProtection = builder.Services.AddDataProtection().SetApplicationName("MoneyTracker");
            var dataProtectionKeysPath = builder.Configuration["DataProtection:KeysPath"];
            if (!string.IsNullOrWhiteSpace(dataProtectionKeysPath))
            {
                dataProtection.PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeysPath));
            }

            // Browser session: an auth cookie that only carries claims + a session id; the API tokens live in SessionTokenStore.
            builder.Services.AddSingleton<SessionTokenStore>();
            builder.Services.AddHttpContextAccessor();
            builder.Services.AddScoped<IAccessTokenProvider, SessionAccessTokenProvider>();
            builder.Services.AddMoneyTrackerApiClient(builder.Configuration);
            builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
                .AddCookie(options =>
                {
                    options.LoginPath = "/login";
                    options.AccessDeniedPath = "/login";
                    options.SlidingExpiration = true;
                    options.ExpireTimeSpan = TimeSpan.FromDays(14);
                    options.Events.OnValidatePrincipal = async context =>
                    {
                        // No tokens for this session (UI restarted, or the API refused the refresh): sign in again.
                        var sessions = context.HttpContext.RequestServices.GetRequiredService<SessionTokenStore>();
                        if (sessions.Get(context.Principal?.FindFirstValue(SessionTokenStore.SessionIdClaim)) is null)
                        {
                            context.RejectPrincipal();
                            await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                        }
                    };
                });
            builder.Services.AddAuthorization();
            builder.Services.AddCascadingAuthenticationState();

            var cultureInfo = new CultureInfo("en-US");
            CultureInfo.DefaultThreadCurrentCulture = cultureInfo;
            CultureInfo.DefaultThreadCurrentUICulture = cultureInfo;

            builder.Host.UseSerilog();

            builder.Services.Configure<UISettings>(builder.Configuration.GetSection("UISettings"));
            builder.Services.Configure<ApplicationSettings>(builder.Configuration.GetSection("ApplicationSettings"));
            builder.Services.Configure<ForwardedHeadersOptions>(options =>
            {
                options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost;
                options.KnownIPNetworks.Clear();
                options.KnownProxies.Clear();
            });

            builder.Services.AddSingleton<ITimeZoneService, TimeZoneService>();
            builder.Services.AddSingleton<IBrandingService, BrandingService>();
            builder.Services.AddScoped<ICurrentUserKeyProvider, CurrentUserKeyProvider>();
            builder.Services.AddScoped<ProtectedSessionStorage>();
            builder.Services.AddScoped<IFilterStorageService, FilterStorageService>();
            builder.Services.AddScoped<IAccountFilterStateService, AccountFilterStateService>();
            builder.Services.AddScoped<ITransactionFilterStateService, TransactionFilterStateService>();
            builder.Services.AddScoped<IBudgetFilterStateService, BudgetFilterStateService>();
            builder.Services.AddScoped<IDashboardFilterStateService, DashboardFilterStateService>();
            builder.Services.AddScoped<ICategoryFilterStateService, CategoryFilterStateService>();
            builder.Services.AddScoped<ICreditCalendarFilterStateService, CreditCalendarFilterStateService>();
            builder.Services.AddScoped<IRecurringTransactionFilterStateService, RecurringTransactionFilterStateService>();
            builder.Services.AddScoped<IMonthlyReportStateService, MonthlyReportStateService>();
            builder.Services.AddScoped<IRangeReportStateService, RangeReportStateService>();
            builder.Services.AddScoped<IAccountsPanelStateService, AccountsPanelStateService>();
            builder.Services.AddScoped<AccountsDrawerState>();
            builder.Services.AddScoped<AccountsRefreshBus>();

            Log.Logger = new LoggerConfiguration()
                            .WriteTo.Console()
                            .WriteTo.File("Logs/log.txt", rollingInterval: RollingInterval.Day)
                            .CreateLogger();

            builder.Services.AddRazorComponents()
                .AddInteractiveServerComponents();

            var app = builder.Build();

            if (!app.Environment.IsDevelopment())
            {
                app.UseExceptionHandler(errorApp =>
                {
                    errorApp.Run(context =>
                    {
                        var error = context.Features.Get<IExceptionHandlerFeature>()?.Error;
                        if (error is not null)
                            context.RequestServices.GetRequiredService<ILogger<Program>>().LogError(error, "Unhandled application exception.");

                        context.Response.Redirect("/Error");
                        return Task.CompletedTask;
                    });
                });
                // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
                app.UseHsts();
            }

            app.UseForwardedHeaders();
            app.UseHttpsRedirection();
            app.UseAuthentication();
            app.UseAuthorization();

            app.UseAntiforgery();

            app.MapAuthEndpoints();
            app.MapGmailIntegrationEndpoints();

            app.MapStaticAssets();
            app.MapRazorComponents<App>()
                .AddInteractiveServerRenderMode();

            app.Run();
        }
    }
}
