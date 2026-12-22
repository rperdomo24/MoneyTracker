# MoneyTracker Project Map

## What MoneyTracker is
- MoneyTracker is a personal finance tracker built as a .NET 10 Blazor Server app.
- It manages accounts, categories, transactions, transfers, budgets, and dashboard metrics.
- Authentication uses ASP.NET Core Identity with cookie auth (no JWT).
- Beta onboarding now supports invite-only registration with tokenized invitations and public signup disabled.
- Tenant isolation is column-based (`TenantId`) with EF Core query filters and save-time tenant enforcement.
- UI is implemented with MudBlazor components and dialog-based CRUD flows.
- Branding assets (logos/icons/favicons) are resolved through `IBrandingService` to avoid hardcoded image paths across components.
- Dashboard trend visualizations are rendered with ApexCharts in Blazor components.
- Net Worth Trend now has a dedicated data path (`IDashboardService.GetBalanceTrendAsync(DashboardFilterDto)` + `ITransactionRepository.GetTrendEntriesAsync`) to avoid loading full dashboard payloads for a single chart.
- Account details render balance/debt history through a dedicated component (`AccountBalanceTrendCard`) that interprets credit accounts as debt-oriented values for clearer UX.
- Application services expose business operations and return `OperationResult` / `OperationResult<T>`.
- Domain contains entities, enums, constants, and repository interfaces.
- Infrastructure contains EF Core PostgreSQL persistence, repositories, migrations, Identity, JWT, SMTP, Gmail, Hangfire jobs and PDF rendering.
- Error logging persists handled and unhandled auth/email/OTP failures into `ErrorLogs`.
- Authentication outcomes are audited in `AuthAuditLogs` (login, OTP verification/resend, logout, and session redirects).
- Tests focus on application services (`Account`, `Category`, `Transaction`, `Budget`, `Dashboard`, `TimeRange`, `TextImport`).
- DI composition happens in `MoneyTracker.Api/Program.cs` (the only host that touches the database), not in separate extension modules. `MoneyTracker.UI/Program.cs` only wires presentation services and the HTTP clients.
- `MoneyTracker.Api` is the headless REST API (JWT + refresh tokens, Minimal APIs) for the new frontend; see `docs/API.md`.
- `MoneyTracker.ApiClient` (HTTP implementations of the Application service interfaces) lets `MoneyTracker.UI` consume that API without touching Razor components. The UI references only Application + ApiClient.
- Data is persisted through `MoneyTrackerDbContext` (`IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>`) and repositories.
- App-level timezone handling is centralized via `ITimeZoneService`.

## Architecture
```text
MoneyTracker.UI (Blazor Server + MudBlazor, presentation only)
    -> MoneyTracker.ApiClient (HTTP implementations of Application interfaces)
        -> MoneyTracker.Api (REST host: DI composition, JWT auth, Hangfire)   [over HTTP]
MoneyTracker.UI / MoneyTracker.ApiClient / MoneyTracker.Api
    -> MoneyTracker.Application (DTOs, services, validators, mappers, OperationResult)
        -> MoneyTracker.Domain (entities, enums, constants, repository interfaces)
            <- MoneyTracker.Infrastructure (EF Core, Identity, repos, migrations, JWT, SMTP, Gmail, jobs, PDF) <- referenced by Api and Tests only
MoneyTracker.Tests -> tests Application services with mocks
```

## Auth and tenancy snapshot
- Identity user: `ApplicationUser : IdentityUser<Guid>` with `TenantId` and `DisplayName`.
- Tenant ownership contract: `ITenantOwned` implemented by business entities.
- Tenant context: `ICurrentUserService` / `ITenantContext` resolves `TenantId` and `UserId` from claims.
- Claim issuance: `ApplicationUserClaimsPrincipalFactory` adds `tenant_id` claim at sign-in.
- Auth pages use `AuthLayout` (no app navigation shell behind login/register/OTP).
- `AuthLayout` now owns a dedicated auth theme + branded centered shell; auth pages provide only page-specific form content.
- Auth POST flows are handled via server endpoints (`/auth/login`, `/auth/login-otp`, `/auth/login-otp/resend`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/resend-confirmation`, `/auth/invite-register`, `/auth/logout`) to safely issue cookies in Blazor Server.
- Login flow is hard-enabled for OTP and lockout (`MaxFailedAccessAttempts=3`, temporary lockout window configured in Identity options).
- Verification codes are persisted in `UserVerificationCodes` and validated server-side (hashed code, expiry, resend cooldown, max-attempt invalidation).
- Unconfirmed users are redirected to `/verify-email-pending` to resend confirmation outside the login form.
- Invitation records are persisted in `UserInvitations`; invited users complete account creation at `/invite/register`.
- Email links use `ApplicationSettings.PublicBaseUrl` in production. Request-host fallback is development-only.
- Forwarded headers are enabled so absolute URL generation works behind a reverse proxy or VPS.

## Folder and project map
- `MoneyTracker.UI`: `Program.cs` (presentation wiring), Razor pages/components, UI state services, filters, dialogs, browser session (`Services/Auth`), form endpoints (`Endpoints`).
- `MoneyTracker.UI/Services/Branding`: centralized asset mapping (`BrandingAsset`, `IBrandingService`, `BrandingService`) used by app head metadata and layouts.
- `MoneyTracker.Application`: service layer, DTOs, FluentValidation validators, mapping extensions, shared result/message types.
- `MoneyTracker.Domain`: entities (`Account`, `Category`, `Transaction`, `Budget`, `UserInvitation`), enums, constants, repository contracts.
- `MoneyTracker.Infrastructure`: `MoneyTrackerDbContext`, repositories, migrations, seeders, `ErrorLogService`, `TokenAuthService`, print (PDF) services.
- `MoneyTracker.Tests`: xUnit + Moq tests for service behavior.
- `docker-compose.yml` + `Dockerfile`: containerized app runtime/build definition.

## Where to start reading (top 7 files)
- `MoneyTracker.Api/Program.cs`: DI wiring, DB provider, JWT, Hangfire, CORS/rate limiting, endpoint mapping. `MoneyTracker.UI/Program.cs`: MudBlazor/snackbar setup, cookie session, ApiClient wiring.
- `MoneyTracker.Infrastructure/Persistence/MoneyTrackerDbContext.cs`: data model, relationships, constraints, seeding.
- `MoneyTracker.UI/Services/Branding/BrandingService.cs`: single source for logo/icon/favicons paths used in UI.
- `MoneyTracker.Application/Common/OperationResult.cs`: service return contract pattern.
- `MoneyTracker.UI/Endpoints/AuthEndpoints.cs`: form endpoints for login/OTP/register/reset that call the API and keep the browser session. Credentials, OTP and email links are handled by `MoneyTracker.Api`.
- `MoneyTracker.Application/Services/TransactionService.cs`: largest business flow surface (CRUD, filters, transfers, duplication).
- `MoneyTracker.Application/Mappers/Transactions/TransactionMapper.cs`: explicit map conventions and timezone conversion behavior.
- `MoneyTracker.UI/Components/Pages/Transactions/Transactions.razor`: primary end-user CRUD/filter flow in UI.
- `MoneyTracker.UI/Components/Pages/Overview/Overview.razor`: dashboard orchestration and module composition.

## Main business flows found (top 5)
- Accounts CRUD + balance sync/adjustment (`Accounts.razor`, `AccountService.cs`).
- Categories CRUD + parent/child support (`Categories.razor`, `CategoryService.cs`).
- Transactions CRUD + filtering + bulk delete (`Transactions.razor`, `TransactionService.cs`).
- Transfers (paired transactions) create/update/delete/duplicate (`AddTransactionModal.razor`, `TransactionService.cs`, `TransferMapper.cs`).
- Budgets monthly management + usage overview (`Budgets.razor`, `BudgetService.cs`).
- Invite-only beta onboarding + email-based account creation (`Settings.razor`, `InviteRegister.razor`, `UserInvitationService.cs`).

## Timezone handling notes
- Both hosts register `ITimeZoneService` as singleton in their `Program.cs`.
- Default timezone comes from `ApplicationSettings.DefaultTimeZone` in configuration.
- Transaction mapping converts UTC <-> local in mappers (`TransactionMapper.cs`).
- Date range filtering for periods/custom ranges uses `TimeRangeService` + timezone conversion.
- `TimeZoneService` falls back to UTC if configured timezone is invalid (`Application/Services/TimeZoneService.cs`).
- Local month/day aggregations used in charts and summaries must be based on converted local timestamps, not raw UTC day boundaries.

## Data access concurrency notes
- Blazor Server pages can trigger concurrent refreshes (lists, charts, drawers) inside one user circuit.
- EF Core `DbContext` is not thread-safe for parallel operations on the same instance.
- Repository pattern now isolates EF operations per method execution to avoid `"A second operation was started on this context instance..."` runtime failures.

## Security and operations notes
- Configure `ApplicationSettings.PublicBaseUrl` before enabling invitation or confirmation emails in any deployed environment.
- Auth/OTP/SMTP/invitation failures are persisted through `IErrorLogService` into the `ErrorLogs` table.
- Persisted handled logs should avoid storing raw invitation tokens, OTP values, or full email addresses.
- Auth lifecycle auditing is persisted through `IAuthAuditService` into `AuthAuditLogs` and should use masked identifiers instead of sensitive values.
- Cookie auth redirect-to-login events are audited to detect session expiration or invalid session patterns.
