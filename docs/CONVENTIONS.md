# Conventions

## Naming conventions
- DTOs use `Dto` suffix (example: `AccountDto`, `TransactionDto`, `BudgetDto`).
- Services use `*Service` naming and interfaces use `I*Service`.
- Repositories use `*Repository` naming and interfaces use `I*Repository`.
- Validators use `*Validator` and inherit `AbstractValidator<T>`.
- Mapper extension classes live under `MoneyTracker.Application/Mappers`.

## OperationResult rules
- Application service methods return `OperationResult` or `OperationResult<T>`.
- Use static factories:
  - `OperationResult.Ok(...)` / `OperationResult.Fail(...)`
  - `OperationResult<T>.Ok(data, message)` / `OperationResult<T>.Fail(message)`
- Shared operation messages are centralized in:
  - `MoneyTracker.Application.Common.OperationMessages`
- Keep service-level flow result-based (avoid exception-driven normal control flow).

## Mapping rules
- Mapping is explicit and centralized via extension methods:
  - `MapToDto`, `MapToEntity`, `UpdateEntity`.
- Main mapper locations:
  - `MoneyTracker.Application/Mappers/*`
  - `MoneyTracker.Application/Mappers/Transactions/*`
- `AutoMapper` is not used (no `AutoMapper` references found).
- Manual mappers are mandatory for object transformations between layers; do not add mapping libraries.
- New or changed DTO/entity conversions must be implemented in mapper files, not inline in UI/components.

## Architecture boundary rules
- UI (`MoneyTracker.UI`) must depend on `MoneyTracker.Application` contracts only.
- Do not inject or reference `MoneyTracker.Infrastructure` types directly in Razor components/pages.
- Persistence and Identity implementation details stay in `MoneyTracker.Infrastructure`.

## Testing rules
- Every new service behavior must include unit tests for success and failure paths.
- Add or update tests under `MoneyTracker.Tests/Services` when adding/altering application use-cases.
- No feature is complete without validating impacted tests.

## Logging and security rules
- Every new auth, registration, invitation, OTP, or email flow must persist controlled failures and unexpected exceptions through `IErrorLogService`.
- Prefer `LogExceptionAsync(exception, customMessage)` for exceptions and `LogMessageAsync(...)` for handled failures.
- In `catch` blocks, preserve the original exception details in logs/persisted logs (type, message, stack trace) for debugging.
- User-facing responses from services/endpoints should return safe generic messages while internal logs keep full exception context.
- Do not persist raw passwords, OTP values, invitation tokens, or full email addresses in application error logs.
- For persisted auth/email logs, prefer masked email text or existing user and tenant ids.
- Authentication audit events (success/failure) must be persisted through `IAuthAuditService` into `AuthAuditLogs`.
- For auth auditing, store action, outcome, reason, masked identity, and request context (`ip`, `user-agent`, `path`, `traceId`).
- Email links sent from the server must use `ApplicationSettings.PublicBaseUrl` in non-development environments.
- Do not rely on request-host fallback for production email links.

## Timezone and DateTime rules
- Business data must be stored in UTC and converted to local time only for presentation.
- Use `ITimeZoneService` as the single conversion source (`ConvertToUtc`, `ConvertFromUtc`, `GetNowInUtc`, local-now helpers).
- Date filters and period aggregations shown to users must be computed in local time boundaries, not raw UTC day boundaries.
- Mapper and service layers are responsible for UTC/local conversions; UI should not duplicate timezone math.

## DbContext concurrency rules
- Do not run parallel operations on the same `DbContext` instance.
- Repository methods that can be triggered concurrently from Blazor UI flows should use isolated context instances per operation.
- If multiple UI components refresh at once (drawers/charts/lists), backend data access must avoid sharing the same active EF operation.

## Commenting rules
- Keep comments in English only.
- Add comments only when they provide non-obvious, high-value context.
- Avoid redundant comments that restate obvious code.

## Validator rules
- Validation library: FluentValidation.
- Validators are registered explicitly in `MoneyTracker.Api/Program.cs`.
- Validators are grouped by feature (`Validators/Budgets`, `Validators/Transaction`, etc.).

## UI conventions
- UI stack: Blazor Server + MudBlazor (`MudBlazor` package in `MoneyTracker.UI.csproj`).
- Dialog structure in this repo uses:
  - `<MudDialog><TitleContent>...<DialogContent>...<DialogActions>...</MudDialog>`
- Authentication pages must use `@layout Layout.AuthLayout`; keep shared shell/theme/branding in the layout, not duplicated per page.
- Branding logos/icons/favicons must be resolved through `IBrandingService` + `BrandingAsset` (avoid hardcoded `/images/...` paths in components).
- Snackbar pattern:
  - `ISnackbar` injected into pages/components.
  - Global provider in `MainLayout.razor` (`<MudSnackbarProvider />`).

## Dropdown / selector rules
- Never build a new `MudSelect`/`MudAutocomplete` for an app entity or shared enum. Use the components in `MoneyTracker.UI/Components/Shared/Selectors/` (add `@using MoneyTracker.UI.Components.Shared.Selectors`):
  - Entities: `AccountSelector` (optional extra option, e.g. "Someone else"), `AccountMultiSelect` (grouped by type, shows hidden accounts by default because it is used in filters), `CategorySelector`, `MerchantSelector`, `GoalSelector`, `LoanSelector`, `TransactionLinkAutocomplete`.
  - Enums: `TimePeriodSelect`, `CategoryTypeSelect` (single or `MultiSelection`), `PaycheckPeriodSelect`, `RecurringFrequencySelect`, `PaymentFrequencySelect`.
- Entity selectors show icon + name, sorted alphabetically (case-insensitive) and skip items with `IsHidden = true` unless it is the current selection. Do this through `SelectorHelper.VisibleSorted`, never with an ad-hoc `OrderBy`/`Where` in the page.
- `IsHidden` (Account, Category, Merchant) only affects dropdowns; lists, filters and reports still show hidden items. Do not filter it in services.
- Enum labels and icons live in `TimePeriodFilterExtensions`, `PaycheckPeriodExtensions`, `FrequencyExtensions` and `CategoryExtensions`; do not hardcode them per screen. A screen that offers fewer options passes `Options`.
- Selectors follow the `Selected<X>` + `Selected<X>Changed` parameter pattern (`Value`/`ValueChanged` for enums) so `@bind-...` works. Callers decide which items to offer (e.g. only active goals/loans); the selector sorts and hides.
- Need a new combo or a new option (e.g. a `Dense` or `Placeholder` parameter)? Extend the existing selector instead of copying its markup. Check the build for new `CS8669` warnings: `CategorySelector` already has a baseline of 32 and extra parameters on it add more.
- Known exception with its own markup: `Rules/ConditionRow` (rule field/operator/value selects that depend on each other).

## Auth form postback rules
- Forms posting to `/auth/*` endpoints must use plain HTML `<form method="post">` plus `<AntiforgeryToken />`.
- Every server-bound value must be posted with an explicit `name` field (`<input name="...">` or hidden mirror input) so endpoint binding is reliable.
- Do not rely on UI-only component state for values expected by auth endpoints; verify submitted payload fields match endpoint parameter names.

## Razor and MudBlazor guardrails
- Use only documented MudBlazor component parameters for the installed version in this repo.
- Do not use legacy/invalid params (for example, deprecated aliases) when analyzer reports `MUD0002`.
- In Razor attributes, avoid mixed markup/escaped-string expressions that can break parsing.
- For dynamic classes/text with string arguments, prefer small helper properties/methods over complex inline expressions.
- Keep component nullability explicit (`string.Empty` over `null` for non-nullable strings, null-guard optional references).
- For transfer/pair components, guard nullable paired objects before dereferencing.
- Reuse shared helpers (`CurrencyHelper`, transaction type helpers, filter helpers) to keep UI behavior consistent.

## Do and don't
- Do return `OperationResult` from services.
- Do reuse `OperationMessages` when possible.
- Do keep mapping in mapper extension files.
- Do use FluentValidation validators for DTO validation.
- Do centralize repeatable messages and labels into constants (`OperationMessages`, feature constants) instead of hardcoded strings.
- Do register dependencies in `Program.cs` consistently.
- Do convert dates through `ITimeZoneService` for transaction-related flows.
- Do follow existing MudBlazor dialog structure.
- Do keep feature UI under `MoneyTracker.UI/Components/Pages/<Feature>`.
- Do keep mobile page containers compact and consistent (`pa-1 pa-sm-6` baseline for full-width pages unless intentionally different).
- Don't introduce AutoMapper.
- Don't bypass mappers with ad-hoc property mapping in UI.
- Don't leave repeated user/system text hardcoded when it can be centralized in constants.
- Don't add secrets to docs/config commits.
- Don't change architecture boundaries without explicit agreement.
- Don't replace dialog pattern with `MudDialogTitle/MudDialogContent/MudDialogActions` unless repo standard changes.
- Don't commit UI changes without a successful `dotnet build MoneyTracker.UI/MoneyTracker.UI.csproj --no-restore`.
