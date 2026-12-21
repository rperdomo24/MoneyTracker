# MoneyTracker.Api

Headless REST API for the new frontend. Reuses `Application` services unchanged; the Blazor `MoneyTracker.UI` keeps working in parallel until cutover.

## Layout
- `MoneyTracker.Api/Program.cs`: DI (mirror of `MoneyTracker.UI/Program.cs`, UI-only services omitted), JWT bearer, CORS, rate limiter, OpenAPI.
- `MoneyTracker.Api/Endpoints/*`: one file per feature, thin wrappers over `I*Service`. `OperationResultExtensions.ToHttp()` maps `OperationResult` to HTTP (400, or 404 for `OperationMessages.NotFound`).
- `MoneyTracker.Api/Auth/JwtTokenService.cs`: implements `ITokenService` (access + OTP challenge tokens).
- `MoneyTracker.Infrastructure/Services/TokenAuthService.cs`: stateless counterpart of `LoginService`/`LoginOtpService` (those need `SignInManager` cookies).
- Table `RefreshTokens` (migration `AddRefreshTokens`): SHA-256 hashed tokens, rotation, reuse detection.

## Auth flow (JWT)
1. `POST /api/v1/auth/login {email,password}` -> `{challengeToken, otpExpiresAtUtc}` (OTP emailed).
2. `POST /api/v1/auth/login-otp {challengeToken,code}` -> `{accessToken, refreshToken, ...ExpiresAtUtc}`.
3. Send `Authorization: Bearer <accessToken>` (15 min). Claims: `sub`, `tenant_id`, `email`.
4. `POST /api/v1/auth/refresh {refreshToken}` rotates the pair (30 days). Replaying an already-rotated token (after a 10 s grace) revokes every session of that user.
5. `POST /api/v1/auth/logout {refreshToken}`.
Any auth failure is `401` with a ProblemDetails `detail`. `/auth/*` is rate limited to 10 req/min per IP (429).

Public flows: `register` (only if `ApplicationSettings:EnablePublicRegistration`), `GET invitations/{token}`, `invite-register`, `forgot-password`, `reset-password`, `confirm-email`, `resend-confirmation`. Email links use `ApplicationSettings:PublicBaseUrl`, so the frontend must serve `/confirm-email?userId&code` and the invite route it passes as `inviteUrlTemplate` (`POST /api/v1/invitations`, template must start with `PublicBaseUrl` or a `Cors:AllowedOrigins` entry and contain `{token}`).

## Contract notes
- Enums are serialized as strings. OpenAPI: `GET /openapi/v1.json` (use it to generate the SPA client).
- Filters with lists are `POST` bodies: `/transactions/search`, `/dashboard/*`, `/reports/*`.
- Attachments: list is metadata only, bytes from `/{id}/content`; uploads are multipart.
- Gmail OAuth: `GET /email-import/authorization-url` -> `{url}`; Google redirects to `GmailSettings:RedirectUri` (frontend page) with `code&state`; then `POST /email-import/connect {code,state}`. `state` is a 10 min signed value bound to the user.

## Configuration
| Key | Notes |
|---|---|
| `Jwt:SigningKey` | required, 32+ chars (startup fails in non-Development otherwise). Never commit. |
| `Jwt:Issuer/Audience/AccessTokenMinutes/RefreshTokenDays` | optional |
| `Cors:AllowedOrigins` | frontend origins |
| `DataProtection:KeysPath` | share the volume with `moneytracker-web` so protected Gmail tokens stay readable |
| `GmailSettings:RedirectUri` | frontend callback page |

Docker: `docker compose up --build -d` starts `moneytracker-api` (port 8092 on loopback, `Dockerfile.api`) and `moneytracker-web`, which depends on it. Env vars in `.env.example` (`JWT_SIGNING_KEY` is required by both, `API_CORS_ORIGIN`, `GMAIL_API_REDIRECT_URI`).

## Not migrated yet (by design)
- Hangfire server and recurring jobs still run only in `MoneyTracker.UI` (running both would execute jobs twice). Move them to the API at cutover and remove them from the UI.
- PDF printing (`ITransactionPrintService`, `ILoanPrintService`, QuestPDF) is UI-only.
- Duplicated DI between the two `Program.cs` files is temporary; delete the UI copy at cutover.

## Security notes
- Refresh rotation is atomic (`TryRotateAsync`, single `UPDATE ... WHERE RevokedAtUtc IS NULL`); the loser of a concurrent refresh gets 401. Logout follows the rotation chain.
- The API trusts `X-Forwarded-For` (same as the UI) for rate limiting and audit IPs, so compose publishes it on `127.0.0.1:8092` only. Reach it through the reverse proxy; do not expose the port directly.
- Rate limits per IP: `auth` 10/min (login, OTP, register, reset, invitations), `auth-session` 60/min (refresh, logout).
- Login burns a dummy password hash for unknown emails to equalize timing.
- Known/accepted, same as the legacy UI: 3 wrong passwords or OTPs lock an account for 5 min (lockout DoS by anyone who knows the email); `register` and `resend-confirmation` reveal whether an email has an account; any signed-in user can invite (`UserInvitationService` only checks authentication, and each invitee gets their own tenant). Add a role/policy there if the beta must stay invite-by-admin-only.
- Access JWTs cannot be revoked before expiry (15 min).

## How the Blazor UI consumes the API
- `MoneyTracker.ApiClient` implements the Application service interfaces over HTTP (`Api*Service`, one per feature), so Razor components keep injecting `IAccountService`, `ITransactionService`, ... unchanged. `AddMoneyTrackerApiClient()` (UI `Program.cs`) registers them in place of the real services.
- Login/OTP/registration/reset stay in the UI (cookie + Identity). The UI acts as a BFF: `ApiHttpClient` signs a short-lived JWT (`sub`, `tenant_id`) for the already-authenticated user on every call, so **UI and API must share `Jwt:SigningKey`**. `ITokenService`/`JwtTokenService` live in Infrastructure for that reason.
- `ApiHttpClient` turns responses back into `OperationResult`: 2xx -> `Ok` (success message from the `X-Operation-Message` header), ProblemDetails `detail` -> `Fail(message)`, 401 -> "session expired", transport errors -> generic "temporarily unavailable" (details only in logs).
- Still local in the UI on purpose: `IUserProfileService`, `IUserInvitationService`, `IEmailConfirmationService`, `IEmailImportService` (OAuth callback + Hangfire sync live in the UI) and `ITextImportService` (the Hangfire `EmailSyncEngine` calls it with an explicit tenant and no user, which a token-based proxy cannot do). Move them together with the jobs at cutover.
- Config: `ApiClient:BaseUrl` (compose sets `http://moneytracker-api:8092`; default `http://localhost:5055`), `ApiClient:TimeoutSeconds`, `Jwt:SigningKey`. The compose `moneytracker-web` service now `depends_on` `moneytracker-api` and both read `JWT_SIGNING_KEY`.
- Local dev: run `MoneyTracker.Api` first (profile `http`, port 5055) and set the same `Jwt:SigningKey` for both projects via user-secrets (`dotnet user-secrets set Jwt:SigningKey <32+ chars>`).
