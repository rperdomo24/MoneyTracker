# Despliegue: API en VPS (Contabo) y Web en Cloudflare

## Antes de publicar
1. Rota en Google Cloud cualquier client secret OAuth que haya estado en este repositorio (es público).
2. `.env` del VPS, como mínimo:
   - `JWT_SIGNING_KEY` (`openssl rand -base64 48`). Sin ella la API no arranca.
   - `MT_PROXY_KEY` (`openssl rand -base64 32`). La misma en la Web; así la API ve la IP real del cliente.
   - `APP_INVITATION_ADMINS` (tus correos, separados por coma). Vacío: nadie puede invitar.
   - `APP_PUBLIC_BASE_URL` = URL pública de la Web. Deja `APP_ENABLE_PUBLIC_REGISTRATION` sin definir.
   - No definas `MT_INSECURE_COOKIES`.

## VPS
- Publica solo 80/443 (ufw). La API escucha en `127.0.0.1:8092`; ponle delante Traefik, Caddy o nginx con TLS en un subdominio (por ejemplo `api.tudominio.com`).
- El proxy debe **sobrescribir o añadir** `X-Forwarded-For` y `X-Forwarded-Proto`.
- Los contenedores .NET ya no corren como root. Si tienes volúmenes anteriores, cambia su dueño una sola vez:
  `docker compose run --rm --user root --entrypoint chown moneytracker-api -R 1654 /app/keys /app/Logs`
- Las migraciones no se aplican solas: `dotnet ef database update --project MoneyTracker.Infrastructure --startup-project MoneyTracker.Api` (este cambio no agrega ninguna).
- El panel de Hangfire y `/openapi` solo existen en Development.

## Web en Cloudflare Workers (pendiente)
Falta el adaptador `@opennextjs/cloudflare` + `wrangler` (paquetes nuevos, requieren aprobación). Puntos a comprobar:
- `proxy.ts` de Next 16 tiene soporte experimental en OpenNext.
- Límite de tamaño y CPU del plan gratuito.
- Variables: `MT_API_BASE_URL=https://api.tudominio.com` (siempre https) y el secreto `MT_PROXY_KEY`.
- Cabeceras de seguridad para archivos estáticos: `public/_headers`.
- El refresco de sesión compartido no cruza instancias; probar peticiones simultáneas con la cookie de acceso vencida.
