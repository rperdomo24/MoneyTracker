using System.Globalization;

using System.Text.Json.Serialization;
using FluentValidation;
using Hangfire;
using Hangfire.PostgreSql;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using MoneyTracker.Infrastructure.Auth;
using MoneyTracker.Infrastructure.Jobs;
using MoneyTracker.Api;
using MoneyTracker.Api.Endpoints;
using MoneyTracker.Api.Services;
using MoneyTracker.Api.Settings;
using MoneyTracker.Application.Constants.Configuration;
using MoneyTracker.Application.DTOs;
using MoneyTracker.Application.DTOs.Auth;
using MoneyTracker.Application.DTOs.Budgets;
using MoneyTracker.Application.DTOs.Calendar;
using MoneyTracker.Application.DTOs.CardBenefits;
using MoneyTracker.Application.DTOs.Gmail;
using MoneyTracker.Application.DTOs.Transactions;
using MoneyTracker.Application.Interfaces;
using MoneyTracker.Application.Services;
using MoneyTracker.Application.Validators.Accounts;
using MoneyTracker.Application.Validators.Auth;
using MoneyTracker.Application.Validators.Budgets;
using MoneyTracker.Application.Validators.Calendar;
using MoneyTracker.Application.Validators.CardBenefits;
using MoneyTracker.Application.Validators.Categories;
using MoneyTracker.Application.Validators.Gmail;
using MoneyTracker.Application.Validators.Transaction;
using MoneyTracker.Domain.Interfaces;
using MoneyTracker.Infrastructure.Persistence;
using MoneyTracker.Infrastructure.Persistence.Repositories;
using MoneyTracker.Infrastructure.Services;
using Serilog;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
var services = builder.Services;

CultureInfo.DefaultThreadCurrentCulture = CultureInfo.DefaultThreadCurrentUICulture = new CultureInfo("en-US");

Log.Logger = new LoggerConfiguration()
    .MinimumLevel.Override("Microsoft.EntityFrameworkCore", Serilog.Events.LogEventLevel.Warning)
    .WriteTo.Console()
    .WriteTo.File("Logs/api-log.txt", rollingInterval: RollingInterval.Day)
    .CreateLogger();
builder.Host.UseSerilog();

// ---- Settings ----
services.Configure<ApplicationSettings>(config.GetSection("ApplicationSettings"));
services.Configure<EmailSettings>(config.GetSection("EmailSettings"));
services.Configure<GoogleAiSettings>(config.GetSection("GoogleAiSettings"));
services.Configure<GmailSettings>(config.GetSection("GmailSettings"));
services.Configure<JwtSettings>(config.GetSection("Jwt"));
services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost;
    // Only a proxy on the private network (Traefik, nginx) may name the client; a public caller cannot spoof its IP.
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
    foreach (var (prefix, length) in new[] { ("127.0.0.0", 8), ("10.0.0.0", 8), ("172.16.0.0", 12), ("192.168.0.0", 16), ("::1", 128), ("fc00::", 7) })
        o.KnownIPNetworks.Add(new System.Net.IPNetwork(System.Net.IPAddress.Parse(prefix), length));
});
// Attachments are the largest legitimate body (10 MB).
builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = 11 * 1024 * 1024);

// ---- Data protection (same app name + key path as the Blazor UI so protected Gmail tokens stay readable) ----
var dataProtection = services.AddDataProtection().SetApplicationName("MoneyTracker");
var keysPath = config["DataProtection:KeysPath"];
if (!string.IsNullOrWhiteSpace(keysPath))
    dataProtection.PersistKeysToFileSystem(new DirectoryInfo(keysPath));

// ---- Persistence + Identity (core only: no cookie scheme, JWT is the default) ----
services.AddDbContext<MoneyTrackerDbContext>(o => o.UseNpgsql(config.GetConnectionString("DefaultConnection")));
services.AddIdentityCore<ApplicationUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.SignIn.RequireConfirmedEmail = true;
        o.Lockout.AllowedForNewUsers = true;
        o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);
        o.Lockout.MaxFailedAccessAttempts = 5;
        o.Password.RequiredLength = 10;
        o.Password.RequireDigit = true;
        o.Password.RequireLowercase = true;
        o.Password.RequireUppercase = true;
        o.Password.RequireNonAlphanumeric = false;
    })
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<MoneyTrackerDbContext>()
    .AddDefaultTokenProviders();
services.AddSingleton<ILookupNormalizer, LowerInvariantLookupNormalizer>();
services.AddScoped<IUserClaimsPrincipalFactory<ApplicationUser>, ApplicationUserClaimsPrincipalFactory>();

// ---- JWT bearer (token issuance comes in the auth phase) ----
var jwt = config.GetSection("Jwt").Get<JwtSettings>() ?? new JwtSettings();
if (jwt.SigningKey.Length < 32 && !builder.Environment.IsDevelopment())
    throw new InvalidOperationException("Jwt:SigningKey must be at least 32 characters.");
services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = jwt.Issuer,
            ValidAudience = jwt.Audience,
            IssuerSigningKey = jwt.CreateKey(),
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = "sub"
        };
    });
services.AddAuthorization();

services.AddHttpContextAccessor();
services.AddScoped<ClaimsCurrentUserService>();
services.AddScoped<ICurrentUserService>(sp => sp.GetRequiredService<ClaimsCurrentUserService>());
services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<ClaimsCurrentUserService>());
services.AddScoped<ITenantBootstrapService, TenantBootstrapService>();
services.AddScoped<ISystemCategoryResolver, SystemCategoryResolver>();

// ---- Application / Infrastructure registrations (mirror of MoneyTracker.UI/Program.cs, UI-only services omitted) ----
services.AddSingleton<ITimeZoneService, TimeZoneService>();
services.AddScoped<IErrorLogService, ErrorLogService>();
services.AddScoped<IAuthAuditService, AuthAuditService>();
services.AddScoped<IEmailSenderService, SmtpEmailSenderService>();
services.AddSingleton<IEmailTemplateRenderer, EmailTemplateRenderer>();
services.AddScoped<ITimeRangeService, TimeRangeService>();

services.AddScoped<ICategoryRepository, CategoryRepository>();
services.AddScoped<IAccountRepository, AccountRepository>();
services.AddScoped<ITransactionRepository, TransactionRepository>();
services.AddScoped<IUserInvitationRepository, UserInvitationRepository>();
services.AddScoped<IBudgetRepository, BudgetRepository>();
services.AddScoped<ICardBenefitRepository, CardBenefitRepository>();
services.AddScoped<IMerchantRepository, MerchantRepository>();
services.AddScoped<ITransactionRuleRepository, TransactionRuleRepository>();
services.AddScoped<ISavingsGoalRepository, SavingsGoalRepository>();
services.AddScoped<ILoanRepository, LoanRepository>();
services.AddScoped<IGlobalSearchRepository, GlobalSearchRepository>();
services.AddScoped<IRecurringTransactionRepository, RecurringTransactionRepository>();
services.AddScoped<ICalendarReminderRepository, CalendarReminderRepository>();
services.AddScoped<INotificationRepository, NotificationRepository>();
services.AddScoped<IAiReportCacheRepository, AiReportCacheRepository>();
services.AddScoped<IAiRangeReportCacheRepository, AiRangeReportCacheRepository>();
services.AddScoped<IAiCallLogRepository, AiCallLogRepository>();
services.AddScoped<IAiTextImportCacheRepository, AiTextImportCacheRepository>();
services.AddScoped<IAiTrainingDataRepository, AiTrainingDataRepository>();
services.AddScoped<IUserReportPreferenceRepository, UserReportPreferenceRepository>();
services.AddScoped<ITransactionAttachmentRepository, TransactionAttachmentRepository>();
services.AddScoped<IGmailConnectionRepository, GmailConnectionRepository>();
services.AddScoped<IEmailImportRuleRepository, EmailImportRuleRepository>();
services.AddScoped<IEmailImportItemRepository, EmailImportItemRepository>();

services.AddScoped<ITransactionService, TransactionService>();
services.AddScoped<ICategoryService, CategoryService>();
services.AddScoped<IAccountService, AccountService>();
services.AddScoped<IUserInvitationService, UserInvitationService>();
services.AddScoped<IDashboardService, DashboardService>();
services.AddScoped<IBudgetService, BudgetService>();
services.AddScoped<IBudgetProposalService, BudgetProposalService>();
services.AddScoped<ICardBenefitService, CardBenefitService>();
services.AddScoped<IMerchantService, MerchantService>();
services.AddScoped<ITransactionRuleService, TransactionRuleService>();
services.AddScoped<ISavingsGoalService, SavingsGoalService>();
services.AddScoped<ILoanService, LoanService>();
services.AddScoped<IGlobalSearchService, GlobalSearchService>();
services.AddScoped<IRecurringTransactionService, RecurringTransactionService>();
services.AddScoped<ICalendarReminderService, CalendarReminderService>();
services.AddScoped<ICalendarService, CalendarService>();
services.AddScoped<INotificationService, NotificationService>();
services.AddScoped<IReportService, ReportService>();
services.AddScoped<ITransactionAttachmentService, TransactionAttachmentService>();
services.AddScoped<IEmailImportService, EmailImportService>();
services.AddScoped<RecurringTransactionGeneratorJob>();
services.AddScoped<NotificationGeneratorJob>();
services.AddScoped<EmailSyncJob>();
services.AddScoped<IReportPreferenceService, ReportPreferenceService>();
services.AddScoped<ITransactionPrintService, TransactionPrintService>();
services.AddScoped<ILoanPrintService, LoanPrintService>();
services.AddScoped<IUserProfileService, UserProfileService>();
services.AddScoped<IFeatureService, FeatureService>();
services.AddScoped<IVerificationCodeService, VerificationCodeService>();
services.AddScoped<IEmailConfirmationService, EmailConfirmationService>();
services.AddScoped<IUserRegistrationService, UserRegistrationService>();
services.AddScoped<IPasswordResetService, PasswordResetService>();
services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
services.AddScoped<ITokenAuthService, TokenAuthService>();
services.AddSingleton<ITokenService, JwtTokenService>();

services.AddHttpClient<ITextImportService, AiTextImportService>();
services.AddHttpClient<IGmailApiClient, MoneyTracker.Infrastructure.Integrations.Gmail.GmailApiClient>();
services.AddScoped<ITokenProtector, DataProtectionTokenProtector>();
services.AddScoped<IEmailSyncEngine, MoneyTracker.Infrastructure.Integrations.Gmail.EmailSyncEngine>();
services.AddSingleton<IEmailSyncScheduler, MoneyTracker.Infrastructure.Integrations.Gmail.HangfireEmailSyncScheduler>();

services.AddScoped<IValidator<CreateTransferDto>, CreateTransferValidator>();
services.AddScoped<IValidator<RegisterRequestDto>, RegisterRequestValidator>();
services.AddScoped<IValidator<LoginRequestDto>, LoginRequestValidator>();
services.AddScoped<IValidator<LoginOtpRequestDto>, LoginOtpRequestValidator>();
services.AddScoped<IValidator<CreateUserInvitationDto>, CreateUserInvitationValidator>();
services.AddScoped<IValidator<AcceptInvitationRequestDto>, AcceptInvitationRequestValidator>();
services.AddScoped<IValidator<CategoryDto>, CategoryValidator>();
services.AddScoped<IValidator<AccountDto>, AccountValidator>();
services.AddScoped<IValidator<TransactionDto>, TransactionValidator>();
services.AddScoped<IValidator<TransactionFilterDto>, TransactionFilterValidator>();
services.AddScoped<IValidator<CreateBudgetDto>, CreateBudgetValidator>();
services.AddScoped<IValidator<UpdateBudgetDto>, UpdateBudgetValidator>();
services.AddScoped<IValidator<CardBenefitDto>, CardBenefitValidator>();
services.AddScoped<IValidator<CalendarReminderDto>, CalendarReminderValidator>();
services.AddScoped<IValidator<EmailImportRuleDto>, EmailImportRuleValidator>();

// Hangfire server + recurring jobs live here: the API is the only process that touches the database.
services.AddHangfire(c => c
    .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
    .UseSimpleAssemblyNameTypeSerializer()
    .UseRecommendedSerializerSettings()
    .UsePostgreSqlStorage(o => o.UseNpgsqlConnection(config.GetConnectionString("DefaultConnection"))));
services.AddHangfireServer(o =>
{
    o.WorkerCount = 2;
    o.Queues = ["default"];
});

// ---- HTTP surface ----
services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
services.AddOpenApi();
services.AddProblemDetails();
// Per-IP throttle on /auth to slow credential stuffing, OTP guessing and email-sending abuse.
services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth-session", http => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1) }));
    // Per user: AI calls cost money and PDFs cost CPU.
    o.AddPolicy("costly", http => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        http.User.FindFirst("sub")?.Value ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("auth", http => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});
var cors = config.GetSection("Cors").Get<CorsSettings>() ?? new CorsSettings();
services.AddCors(o => o.AddDefaultPolicy(p =>
    p.WithOrigins(cors.AllowedOrigins).AllowAnyHeader().AllowAnyMethod().WithExposedHeaders(OperationResultExtensions.MessageHeader)));

var app = builder.Build();

// First, so HSTS and the rate limits see the real scheme and client address.
app.UseForwardedHeaders();
app.UseBffClientIp(config["Proxy:SharedKey"]);
app.Use((context, next) =>
{
    context.Response.Headers.XContentTypeOptions = "nosniff";
    context.Response.Headers.XFrameOptions = "DENY";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    return next();
});

app.UseApiErrors();
if (!app.Environment.IsDevelopment()) app.UseHsts();

// A redirect to another origin makes HttpClient drop the Authorization header, so the local UI (plain http) must not be redirected.
if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
// After authentication: the "costly" policy partitions by user.
app.UseRateLimiter();

if (app.Environment.IsDevelopment())
{
    app.UseHangfireDashboard("/hangfire", new DashboardOptions
    {
        Authorization = [new Hangfire.Dashboard.LocalRequestsOnlyAuthorizationFilter()]
    });
}

// Credit card cut/payment alerts are covered by the daily notification digest below.
// Through DI, not the static RecurringJob class: nothing else initializes JobStorage.Current outside Development.
var jobs = app.Services.GetRequiredService<IRecurringJobManager>();
jobs.RemoveIfExists("card-reminders-daily");
jobs.AddOrUpdate<RecurringTransactionGeneratorJob>("recurring-transactions-daily", job => job.ExecuteAsync(), "0 6 * * *");
jobs.AddOrUpdate<NotificationGeneratorJob>("notification-alerts-daily", job => job.ExecuteAsync(), "0 8 * * *");

// A failure here must not keep the API down (e.g. migrations not applied yet): nobody gains access without the roles.
try
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<IFeatureService>().EnsureRolesAsync();
}
catch (Exception ex)
{
    Log.Error(ex, "Could not set up user roles.");
}

if (app.Environment.IsDevelopment()) app.MapOpenApi().AllowAnonymous(); // /openapi/v1.json for the SPA client generator
app.MapGet("/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapAuthEndpoints();
app.MapPublicAuthEndpoints();
// Signed-in users only: the version is not something to hand to anonymous scanners.
var apiVersion = typeof(Program).Assembly.GetName().Version?.ToString(3);
app.MapGet("/api/v1/version", () => Results.Ok(new { version = apiVersion })).RequireAuthorization();

app.MapAccountEndpoints();
app.MapCategoryEndpoints();
app.MapMerchantEndpoints();
app.MapTransactionEndpoints();
app.MapAttachmentEndpoints();
app.MapBudgetEndpoints();
app.MapDashboardEndpoints();
app.MapGoalEndpoints();
app.MapLoanEndpoints();
app.MapRecurringEndpoints();
app.MapCalendarEndpoints();
app.MapNotificationEndpoints();
app.MapCardBenefitEndpoints();
app.MapRuleEndpoints();
app.MapSearchEndpoints();
app.MapReportEndpoints();
app.MapTextImportEndpoints();
app.MapEmailImportEndpoints();
app.MapProfileEndpoints();
app.MapFeatureEndpoints();

app.Run();
