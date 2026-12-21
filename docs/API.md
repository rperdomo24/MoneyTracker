# MoneyTracker.Api

Headless REST API: the only process that talks to the database, SMTP, AI, Gmail and runs Hangfire. Used by the Blazor `MoneyTracker.UI` (through `MoneyTracker.ApiClient`) and by the future SPA.

## Layout
- `MoneyTracker.Api/Program.cs`: DI, JWT bearer, CORS, rate limiter, OpenAPI, Hangfire server + recurring jobs.
- `MoneyTracker.Api/Endpoints/*`: one file per feature, thin wrappers over `I*Service`. `OperationResultExtensions.ToHttp()` maps `OperationResult` to HTTP (400, or 404 for `OperationMessages.NotFound`).
- `MoneyTracker.Infrastructure/Auth/JwtTokenService.cs`: implements `ITokenService` (access + OTP challenge tokens).
- `MoneyTracker.Infrastructure/Services/TokenAuthService.cs`: stateless counterpart of `LoginService`/`LoginOtpService` (those need `SignInManager` cookies).
- Table `RefreshTokens` (migration `AddRefreshTokens`): SHA-256 hashed tokens, rotation, reuse detection.

## Auth flow (JWT)
1. `POST /api/v1/auth/login {email,password}` -> `{challengeToken, otpExpiresAtUtc}` (OTP emailed).
2. `POST /api/v1/auth/login-otp {challengeToken,code}` -> `{accessToken, refreshToken, ...ExpiresAtUtc}`.
3. Send `Authorization: Bearer <accessToken>` (15 min). Claims: `sub`, `tenant_id`, `email`, `display_name`.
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
| `DataProtection:KeysPath` | keep this volume: it protects the stored Gmail tokens |
| `GmailSettings:RedirectUri` | optional; default is `PublicBaseUrl` + `/integrations/gmail/callback` (the UI callback). Set it only for another frontend |

Docker: `docker compose up --build -d` starts `moneytracker-api` (port 8092 on loopback, `Dockerfile.api`) and `moneytracker-web`, which depends on it. Env vars in `.env.example` (`JWT_SIGNING_KEY` is required by the API only, `API_CORS_ORIGIN`, `GMAIL_API_REDIRECT_URI`, `APP_ENABLE_PUBLIC_REGISTRATION`).

## Security notes
- Refresh rotation is atomic (`TryRotateAsync`, single `UPDATE ... WHERE RevokedAtUtc IS NULL`); the loser of a concurrent refresh gets 401. Logout follows the rotation chain.
- The API trusts `X-Forwarded-For` (same as the UI) for rate limiting and audit IPs, so compose publishes it on `127.0.0.1:8092` only. Reach it through the reverse proxy; do not expose the port directly.
- Rate limits per IP: `auth` 10/min (login, OTP, register, reset, invitations), `auth-session` 60/min (refresh, logout).
- Login burns a dummy password hash for unknown emails to equalize timing.
- Known/accepted, same as the legacy UI: 3 wrong passwords or OTPs lock an account for 5 min (lockout DoS by anyone who knows the email); `register` and `resend-confirmation` reveal whether an email has an account; any signed-in user can invite (`UserInvitationService` only checks authentication, and each invitee gets their own tenant). Add a role/policy there if the beta must stay invite-by-admin-only.
- Access JWTs cannot be revoked before expiry (15 min).

## How the Blazor UI consumes the API
`MoneyTracker.UI` is presentation only: it references `Application` + `ApiClient` (no `Infrastructure`, EF Core, Identity, Hangfire or QuestPDF) and holds no database, SMTP, AI or Gmail credentials. Everything runs in `MoneyTracker.Api`, including login, Hangfire (server + recurring jobs, dashboard on loopback) and PDF rendering.
- `MoneyTracker.ApiClient` implements the Application service interfaces over HTTP (`Api*Service`), so Razor components keep injecting `IAccountService`, `IUserProfileService`, `IEmailImportService`, `ITransactionPrintService`, ... unchanged. `AddMoneyTrackerApiClient()` registers them.
- Session: forms post to the UI's `/auth/*` endpoints, which call the API (`ApiAuthClient`: login -> OTP -> tokens). The UI forwards the client IP (`X-Forwarded-For`) and user agent so the API's per-IP rate limit and audit see the real caller. The auth cookie only carries claims + a session id; the access/refresh tokens live server-side in `SessionTokenStore` and `SessionAccessTokenProvider` refreshes them ~60 s before expiry. A UI restart signs everyone out (in-memory store, single UI instance).
- `ApiHttpClient` turns responses back into `OperationResult`: 2xx -> `Ok` (success message from the `X-Operation-Message` header), ProblemDetails `detail` -> `Fail(message)`, bare 401 -> "session expired", transport errors -> generic "temporarily unavailable". PDFs come back as bytes (`reports/transactions/pdf`, `reports/loans/pdf`, max 5000 rows).
- Gmail OAuth: `/integrations/gmail/connect` asks the API for the authorization URL (state signed by the API) and redirects; Google returns to the UI `/integrations/gmail/callback`, which hands `code`+`state` to `email-import/connect`. The redirect URI defaults to `ApplicationSettings:PublicBaseUrl` + `/integrations/gmail/callback` (set on the API).
- Config (UI): `ApiClient:BaseUrl` (compose: `http://moneytracker-api:8092`; default `http://localhost:5055`), `ApiClient:TimeoutSeconds`, `ApplicationSettings:*`, `DataProtection:KeysPath`. No `Jwt` key.
- Local dev: run `MoneyTracker.Api` (profile `http`, port 5055) first, then the UI. Both projects share the same user-secrets id, so the existing connection string/SMTP/AI secrets work for the API. EF migrations use the API as startup project.
