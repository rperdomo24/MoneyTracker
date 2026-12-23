# Despliegue: API en VPS (Contabo) y Web en Cloudflare

## Antes de publicar
1. Rota en Google Cloud cualquier client secret OAuth que haya estado en este repositorio (es público).
2. `.env` del VPS, como mínimo:
   - `JWT_SIGNING_KEY` (`openssl rand -base64 48`). Sin ella la API no arranca.
   - `MT_PROXY_KEY` (`openssl rand -base64 32`). La misma en la Web; así la API ve la IP real del cliente.
   - `APP_INVITATION_ADMINS` (tus correos, separados por coma). Al arrancar, la API da el rol `Admin` a esas cuentas (ya registradas y confirmadas) y `Basic` a las demás. Vacío: no hay admins. `Admin` puede invitar, tiene todas las funciones y las enciende por persona en Configuración → Funciones. Quitar un correo de aquí no quita el rol: se quita en `AspNetUserRoles`.
   - `APP_PUBLIC_BASE_URL` = URL pública de la Web. Deja `APP_ENABLE_PUBLIC_REGISTRATION` sin definir.
   - No definas `MT_INSECURE_COOKIES`.

## VPS
- Publica solo 80/443 (ufw). La API escucha en `127.0.0.1:8092`; ponle delante Traefik, Caddy o nginx con TLS en un subdominio (por ejemplo `api.tudominio.com`).
- El proxy debe **sobrescribir o añadir** `X-Forwarded-For` y `X-Forwarded-Proto`.
- Los contenedores .NET ya no corren como root. Si tienes volúmenes anteriores, cambia su dueño una sola vez:
  `docker compose run --rm --user root --entrypoint chown moneytracker-api -R 1654 /app/keys /app/Logs`
- Las migraciones no se aplican solas: `dotnet ef database update --project MoneyTracker.Infrastructure --startup-project MoneyTracker.Api` (este cambio no agrega ninguna).
- El panel de Hangfire y `/openapi` solo existen en Development.

## API con Portainer
Stacks → Add stack → Git repository: referencia `refs/heads/master`, compose path `docker-compose.portainer.yml`. Construye la API y la publica en el Traefik existente.
Variables del stack: las de la base (`DB_*`), correo, IA y Gmail, más `TRAEFIK_HOST`, `JWT_SIGNING_KEY`, `MT_PROXY_KEY`, `APP_INVITATION_ADMINS` y `APP_PUBLIC_BASE_URL`. Opcionales: `TRAEFIK_NETWORK` (web) y `TRAEFIK_CERTRESOLVER` (production).

## Web en Cloudflare Workers
Adaptador `@opennextjs/cloudflare` (config en `MoneyTracker.Web/wrangler.jsonc`). El API debe estar publicada por **https** antes.

```bash
cd MoneyTracker.Web
npx wrangler login
npm run cf:deploy
npx wrangler secret put MT_API_BASE_URL   # https://api.tudominio.com
npx wrangler secret put MT_PROXY_KEY      # la misma del VPS
```

Después, en el VPS: `APP_PUBLIC_BASE_URL` = URL de la Web (enlaces de los correos) y, para Gmail, `GMAIL_API_REDIRECT_URI` = `<web>/integrations/gmail/callback` (también en Google Cloud).

- `npm run cf:preview` la prueba en local (variables en `.dev.vars`, sin commitear).
- El soporte de `proxy.ts` (middleware Node) en OpenNext es experimental: revisar la guardia de rutas tras actualizar Next u OpenNext.
- El refresco de sesión compartido no cruza instancias; probar peticiones simultáneas con la cookie de acceso vencida.
- Plan gratuito: 100.000 peticiones/día y 10 ms de CPU por petición.
