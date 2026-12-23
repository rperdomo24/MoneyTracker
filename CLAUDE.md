# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## First read

Before making changes, read:
- `/docs/PROJECT_MAP.md` — entity relationships, data paths, full architecture
- `/docs/CONVENTIONS.md` — patterns, constraints, naming rules

---

## Project overview

**MoneyTracker** — personal finance tracker. Multi-tenant, invite-only beta. Features: accounts, hierarchical categories, transactions (with timezone-aware filters), paired transfers, monthly budgets with forecasting, dashboard with net-worth trend + spending charts, full auth lifecycle (OTP, email verification, invite tokens).

---

## Build / run / test commands

```bash
# UI build safety check (required before UI commit)
dotnet build MoneyTracker.UI/MoneyTracker.UI.csproj --no-restore

# Docker (port 8091)
docker compose up --build -d
docker compose down

# Docker with bundled PostgreSQL
docker compose --profile internal-db up --build -d

# EF Core migrations (run from repo root)
dotnet ef migrations add <Name> --project MoneyTracker.Infrastructure --startup-project MoneyTracker.Api
dotnet ef database update --project MoneyTracker.Infrastructure --startup-project MoneyTracker.Api
```

---

## Version

One number for Api and Web: `<Version>` in `Directory.Build.props` and `version` in `MoneyTracker.Web/package.json`. `.githooks/pre-commit` bumps the patch on every commit; enable it once per clone with `git config core.hooksPath .githooks`. Do not edit the two by hand except to raise major/minor (both together). The version does not deploy anything.

---

## Architecture layers

**Strict dependency rule**: UI → ApiClient → (HTTP) → Api → Application → Domain ← Infrastructure. The UI project references only Application and ApiClient: it must not reference `MoneyTracker.Infrastructure`, EF Core, Identity, Hangfire or hold database/SMTP/AI credentials.

---

## Architecture rules

- UI depends on `Application` interfaces only — never inject Infrastructure types into Razor components.
- Domain interfaces define contracts; Infrastructure implements them.
- No architecture boundary changes without explicit user approval.
- New cross-cutting infrastructure (caching, messaging, etc.) requires confirmation before introduction.

---

## Naming conventions

| Artifact | Pattern | Example |
|---|---|---|
| Service interface | `I<Feature>Service` | `ITransactionService` |
| Service implementation | `<Feature>Service` | `TransactionService` |
| Repository interface | `I<Feature>Repository` | `ITransactionRepository` |
| Repository implementation | `<Feature>Repository` | `TransactionRepository` |
| DTO | `<Feature>Dto` | `TransactionDto` |
| Validator | `<Feature>Validator` | `TransactionValidator` |
| Mapper file | `<Feature>Mapper.cs` | `TransactionMapper.cs` |
| UI page dir | `Components/Pages/<Feature>/` | `Components/Pages/Transactions/` |
| Shared UI | `Components/Shared/` | — |

---

## Service layer conventions

- Every service method returns `OperationResult` or `OperationResult<T>`.
- Use static factories only:
  ```csharp
  OperationResult.Ok() / OperationResult.Fail("message")
  OperationResult<T>.Ok(data, message) / OperationResult<T>.Fail("message")
  ```
- Shared messages live in `MoneyTracker.Application.Common.OperationMessages` — reuse before hardcoding strings.
- No `throw` for expected business failures; use `OperationResult.Fail`.
- Interfaces in `Application/Interfaces/`, implementations in `Application/Services/`.
- Register every new service in `MoneyTracker.Api/Program.cs`; expose it as an endpoint and add an `Api*Service` proxy in `MoneyTracker.ApiClient` so the UI can inject the same interface.

---

## Data access conventions

- Repository interfaces defined in `MoneyTracker.Domain/Interfaces/`.
- Implementations in `MoneyTracker.Infrastructure/Persistence/Repositories/`.
- DbContext: `MoneyTrackerDbContext : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>`.
- Tenancy enforced via EF Core global query filters on `TenantId` — do not bypass them.
- **Concurrency rule**: Blazor Server can trigger parallel component refreshes. Each repository operation must use an isolated `DbContext` instance. Never share an active EF operation across concurrent calls.
- UTC storage only — conversions happen at the service/mapper layer via `ITimeZoneService`.
- Migrations live in `MoneyTracker.Infrastructure/Migrations/`; always generate through the CLI commands above.

---

## DTO / mapper / validator conventions

**DTOs**
- Defined in `Application/DTOs/`.
- Suffix: `Dto` (e.g., `AccountDto`, `BudgetDto`).

**Mappers**
- Explicit extension methods — no AutoMapper, ever.
- Method names: `MapToDto`, `MapToEntity`, `UpdateEntity`.
- Files in `Application/Mappers/` (sub-folders for complex features, e.g., `Mappers/Transactions/`).
- Never map ad-hoc in UI components or service constructors.

**Validators**
- `AbstractValidator<T>` subclasses, grouped by feature: `Application/Validators/<Feature>/`.
- Registered explicitly in `Program.cs` (not via assembly scanning).

---

## OperationResult rules

```csharp
// Void success / failure
OperationResult.Ok()
OperationResult.Fail("Human-readable message")

// Typed success / failure
OperationResult<T>.Ok(data)
OperationResult<T>.Ok(data, "Optional message")
OperationResult<T>.Fail("Human-readable message")
```

UI reads `result.IsSuccess`, `result.Message`, `result.Data`. Services never surface exception stack traces to callers — log internally, return safe generic message.

---

## UI conventions

- Framework: Blazor Server + MudBlazor.
- Feature pages: `Components/Pages/<Feature>/`. Shared components: `Components/Shared/`.
- **Dialog pattern is fixed** — do not change structure:
  ```razor
  <MudDialog>
    <TitleContent>...</TitleContent>
    <DialogContent>...</DialogContent>
    <DialogActions>...</DialogActions>
  </MudDialog>
  ```
- Auth pages: `@layout Layout.AuthLayout`.
- Branding assets: always via `IBrandingService` + `BrandingAsset`. No hardcoded `/images/...` paths.
- Snackbar: inject `ISnackbar`; global provider already in `MainLayout.razor`.
- Reuse shared helpers: `CurrencyHelper`, filter helpers, dialog helpers — do not duplicate view logic.
- **Dropdowns**: never build a new `MudSelect`/`MudAutocomplete` for accounts, categories, merchants, goals, loans, linked transactions, time periods, category types, paycheck periods or frequencies — use the components in `Components/Shared/Selectors/` (alphabetical, icon + name, hide `IsHidden` items). Extend the selector instead of copying markup. Details in `docs/CONVENTIONS.md` → "Dropdown / selector rules".
- Keep component nullability explicit (`string.Empty` over `null` for non-nullable strings).
- Mobile containers: `pa-1 pa-sm-6` baseline for full-width pages unless intentionally different.
- Complex inline Razor expressions → small helper method/property instead.

**Auth forms**:
- Plain HTML `<form method="post">` + `<AntiforgeryToken />`.
- Every endpoint-bound value needs explicit `name` attribute on input.
- Do not rely on Blazor component state for values expected by auth endpoints.

**Email links** (server-generated): use `ApplicationSettings.PublicBaseUrl` — never request-host fallback in production.

---

## Timezone and DateTime rules

- Store UTC; present local time only in UI.
- Single conversion source: `ITimeZoneService` (`ConvertToUtc`, `ConvertFromUtc`, `GetNowInUtc`).
- Date filters / period aggregations computed in local time boundaries, not raw UTC.
- Service and mapper layers own conversions — UI must not duplicate timezone math.

---

## Logging and security

- Auth / email / OTP failures → `IErrorLogService`:
  - Exceptions: `LogExceptionAsync(exception, customMessage)`
  - Handled failures: `LogMessageAsync(...)`
- Auth lifecycle events → `IAuthAuditService`: action, outcome, reason, masked identity, IP, user-agent, path, traceId.
- Never persist raw passwords, OTP values, invite tokens, or full email addresses in logs.
- User-facing error responses: safe generic message. Internal logs: full exception context.

---

## Testing conventions

- Tests live in `MoneyTracker.Tests/Services/`.
- Every new or changed service behavior needs: one success-path test + one failure-path test minimum.
- Use Moq for dependencies; no test should hit a real database or external service.
- No feature is complete without passing tests for all impacted service paths.
- Run `dotnet test MoneyTracker.Tests` before marking work done.

---

## New feature checklist

1. Domain entity + `I<Feature>Repository` interface
2. `<Feature>Repository` in `Infrastructure/Persistence/Repositories/`
3. `<Feature>Dto` in `Application/DTOs/`
4. Mapper: `MapToDto`, `MapToEntity`, `UpdateEntity` in `Application/Mappers/`
5. `<Feature>Validator` in `Application/Validators/<Feature>/`
6. `<Feature>Service` returning `OperationResult` in `Application/Services/`
7. Register service + validator in `Program.cs`
8. UI page/dialog in `Components/Pages/<Feature>/` using MudBlazor dialog pattern
9. Unit tests in `MoneyTracker.Tests/Services/` for success + failure paths

---

## Things Claude must never do

- Introduce AutoMapper or any mapping library.
- Reference `MoneyTracker.Infrastructure` from UI pages/components.
- Change the MudBlazor dialog structure (`MudDialogTitle/MudDialogContent/MudDialogActions` variants).
- Add secrets, tokens, API keys, or personal data to any file.
- Change architecture boundaries without explicit user approval.
- Use exception-driven control flow for expected business failures.
- Map DTOs inline in UI or service constructors — always use mapper extension methods.
- Hardcode `/images/...` paths in components — use `IBrandingService`.
- Duplicate timezone math in UI — use `ITimeZoneService`.
- Commit a formatting-only or comment-only diff — revert it first.
- Ignore `MUD*` analyzer warnings — treat as actionable errors.
- Introduce new nullable warnings (`CS860*`, `CS862*`, `CS8669`) without approval.
- Share a `DbContext` instance across concurrent Blazor operations.

---

## Areas that need confirmation before proceeding

- Any change to architecture layer boundaries or dependency direction.
- Introducing a new third-party package not already in the solution.
- Adding new infrastructure concerns (caching, background jobs, messaging, search).
- Changes to auth flows, identity schema, or tenancy enforcement.
- EF Core schema migrations that drop or rename columns.
- Changes to `Program.cs` middleware pipeline order.
- Cross-feature changes that touch more than one domain module.

---

## UI redesign 2026 (Next.js frontend)

- Owner decision: the redesign is a **new Next.js + React + TypeScript frontend** in `MoneyTracker.Web/` that consumes `MoneyTracker.Api` (JWT, OpenAPI). `MoneyTracker.UI` (Blazor) keeps running until parity, then is retired. The Blazor rules above still apply to `MoneyTracker.UI` and the .NET projects.
- Plan, auth (BFF with httpOnly cookies), routes, data rules and phases: `docs/UI_REDESIGN.md`. Read it before any frontend work.
- Visual/behavior reference: `design/moneytracker-ui/` (React prototype, reference only; never ship it). Port its tokens and primitives; never copy its mock `store.js`.
- Money and dates: format with Intl only, send exact decimal strings, never do timezone math in the client, never `new Date('YYYY-MM-DD')`/`toISOString()` for date-only values. Totals come from the API (single source of truth).
- Ask before adding packages beyond those listed in the plan, before adding endpoints, and before changing any .NET project.
