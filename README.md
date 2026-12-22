# MoneyTracker

Control de finanzas personales: cuentas y tarjetas, categorías, movimientos y transferencias, presupuestos, metas, préstamos, recordatorios, reportes y PDF. Cada usuario ve solo sus datos.

Opcionales: correo (códigos de acceso e invitaciones), importar movimientos con IA y desde Gmail.

## Qué incluye

| Carpeta | Qué es |
|---|---|
| `MoneyTracker.Web` | Web en Next.js (la interfaz actual) |
| `MoneyTracker.Api` | API en .NET 10 |
| `MoneyTracker.UI` | Interfaz anterior en Blazor (no hace falta para usar la app) |
| `MoneyTracker.Application`, `Domain`, `Infrastructure` | Lógica y datos |
| `MoneyTracker.Tests` | Pruebas |

## Levantarla en tu computadora

### Requisitos

- [Docker](https://docs.docker.com/get-docker/) con Docker Compose
- [SDK de .NET 10](https://dotnet.microsoft.com/download) y la herramienta de migraciones: `dotnet tool install --global dotnet-ef`
- Git

### 1. Descargar y configurar

```bash
git clone <url-de-este-repositorio> MoneyTracker
cd MoneyTracker
cp .env.example .env
```

En `.env` cambia como mínimo:

| Variable | Valor |
|---|---|
| `DB_PASSWORD` y `POSTGRES_PASSWORD` | La misma contraseña en las dos |
| `JWT_SIGNING_KEY` | Texto aleatorio de 32 caracteres o más (`openssl rand -base64 48`) |
| `APP_ENABLE_PUBLIC_REGISTRATION` | `true` para crear tu primera cuenta |
| `APP_INVITATION_ADMINS` | Tu correo, si quieres invitar personas |

Nunca subas `.env` a Git (ya está excluido).

### 2. Crear la red y la base de datos

```bash
docker network create jobordermanager_default
docker compose --profile internal-db up -d moneytracker-db
```

`docker-compose.yml` espera esa red externa; el nombre viene de la instalación original. Se crea una sola vez.

Si ya tienes un PostgreSQL usando el puerto 5432, detenlo o cambia el puerto en `docker-compose.yml`.

### 3. Crear las tablas

Sustituye `TU_PASSWORD` por la contraseña de tu `.env`.

PowerShell:

```powershell
$env:ConnectionStrings__DefaultConnection = "Host=localhost;Port=5432;Database=moneytracker;Username=moneytracker;Password=TU_PASSWORD"
dotnet restore MoneyTracker.Api
dotnet ef database update --project MoneyTracker.Infrastructure --startup-project MoneyTracker.Api
Remove-Item Env:ConnectionStrings__DefaultConnection
```

Linux o macOS:

```bash
export ConnectionStrings__DefaultConnection="Host=localhost;Port=5432;Database=moneytracker;Username=moneytracker;Password=TU_PASSWORD"
dotnet restore MoneyTracker.Api
dotnet ef database update --project MoneyTracker.Infrastructure --startup-project MoneyTracker.Api
unset ConnectionStrings__DefaultConnection
```

### 4. Arrancar

```bash
docker compose --profile internal-db up --build -d moneytracker-api moneytracker-next
```

Abre <http://localhost:8093>. La API queda en <http://localhost:8092/health>.

### 5. Crear tu cuenta

1. Entra en <http://localhost:8093/register> y regístrate.
2. Las cuentas nuevas piden un código por correo al iniciar sesión. **Si no configuraste correo**, desactívalo para tu cuenta:

   ```bash
   docker exec moneytracker-db psql -U moneytracker -d moneytracker -c "UPDATE \"AspNetUsers\" SET \"TwoFactorEnabled\"=false WHERE \"Email\"='tu-correo@ejemplo.com';"
   ```

   En PowerShell, ejecuta antes `docker exec -it moneytracker-db psql -U moneytracker -d moneytracker` y escribe la sentencia `UPDATE` dentro.
3. Inicia sesión. Después puedes volver a poner `APP_ENABLE_PUBLIC_REGISTRATION=false` y repetir el paso 4.

Si la sesión no se mantiene (algunos navegadores no aceptan cookies seguras sin `https`), añade `MT_INSECURE_COOKIES=1` al `.env`. Úsalo solo en local.

## Funciones opcionales

| Función | Variables en `.env` |
|---|---|
| Correo (códigos, recuperación, invitaciones) | `EMAIL_*`. Con Gmail, usa una contraseña de aplicación |
| Importar texto o SMS con IA | `AI_PROVIDER`, `GOOGLE_AI_*`; para Vertex AI, `GOOGLE_SA_JSON_LOCAL_PATH` |
| Importar correos del banco desde Gmail | `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` y `GMAIL_API_REDIRECT_URI=http://localhost:8093/integrations/gmail/callback` (registra la misma URI en Google Cloud) |

Para invitar a alguien: **Configuración → Invitar**. Si no hay correo configurado, la pantalla muestra el enlace para que lo compartas.

## Comandos útiles

```bash
docker compose logs -f moneytracker-api          # ver errores de la API
docker compose --profile internal-db down        # detener (los datos se conservan)
```

`down -v` borra también la base de datos.

## Desarrollo

```bash
dotnet test MoneyTracker.Tests
dotnet run --project MoneyTracker.Api             # API en http://localhost:5055

cd MoneyTracker.Web
npm ci
cp .env.example .env.local                        # MT_API_BASE_URL=http://localhost:5055
npm run dev                                       # http://localhost:3000
npm test
```

Para `dotnet run`, define la cadena de conexión y `Jwt__SigningKey` con [user-secrets](https://learn.microsoft.com/aspnet/core/security/app-secrets) o variables de entorno.

## Publicarla en internet

Ver [`docs/DEPLOY.md`](docs/DEPLOY.md). Antes de exponerla: `https`, registro público desactivado, claves nuevas y respaldos de la base.

## Más documentación

- [`docs/PROJECT_MAP.md`](docs/PROJECT_MAP.md): arquitectura y datos
- [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md): patrones del código
