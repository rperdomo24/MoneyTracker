# Rediseño UI 2026 — frontend nuevo en Next.js (React)

**Decisión del dueño (dic 2026):** el rediseño se implementa como un **frontend nuevo en Next.js + React** que consume `MoneyTracker.Api`.
`MoneyTracker.UI` (Blazor) sigue funcionando en paralelo hasta tener paridad y luego se retira.

- Referencia visual y de comportamiento: `design/moneytracker-ui/` (prototipo React + Vite + Tailwind). Demo en vivo: https://claude.ai/artifact/MJLe7D4AABdAyCxaimCxmk
- Ver en local: `cd design/moneytracker-ui && npm install && npm run dev`. Capturas en `design/moneytracker-ui/docs/capturas/`.
- Contrato de la API: `docs/API.md` y `GET /openapi/v1.json`.

---

## 1. Stack y ubicación
| Pieza | Elección |
|---|---|
| Proyecto | `MoneyTracker.Web/` en la raíz del repo (fuera de `MoneyTracker.sln`) |
| Framework | Next.js (App Router) + React 18 + **TypeScript estricto** |
| Estilos | Tailwind con los tokens de `design/moneytracker-ui/src/index.css` y `tailwind.config.js` (copiar tal cual) |
| Componentes | Los de la demo: Radix Dialog (sheets), Radix Popover (combobox), cmdk (⌘K), sonner (toasts con Deshacer), lucide-react (iconos), Recharts (gráficas) |
| Datos | Cliente tipado generado desde `/openapi/v1.json` (`openapi-typescript` + `openapi-fetch`) y TanStack Query para caché, mutaciones y Deshacer |
| Estado de UI | Solo lo local (filtros, panel fijado, tema) — **no** copiar `store.js`: los datos vienen de la API |
| Fuente | Plus Jakarta Sans vía `next/font/google` |

Pedir confirmación antes de agregar paquetes fuera de esta lista.

## 2. Autenticación (patrón BFF)
La API usa JWT: `login` → `login-otp` → `{accessToken 15 min, refreshToken 30 días}` → `refresh` con rotación → `logout`.
Para no exponer tokens al navegador:
1. Pantallas `/login` y `/login/otp` llaman a **route handlers de Next** (`app/api/auth/*`), que llaman a `/api/v1/auth/*`.
2. El refresh token va en cookie **httpOnly, Secure, SameSite=Lax**; el access token en cookie httpOnly de vida corta (o memoria del servidor).
3. Un proxy `app/api/mt/[...path]/route.ts` reenvía las llamadas del cliente a `MoneyTracker.Api` agregando `Authorization: Bearer`, refresca ~60 s antes de expirar y reenvía `X-Forwarded-For` y `User-Agent` (la API los usa para rate limit y auditoría).
4. `middleware.ts` protege las rutas de la app y manda a `/login` si no hay sesión.
5. 401 de la API → intentar refresh una vez → si falla, cerrar sesión. Respetar 429 (`/auth/*` 10 req/min).

Rutas públicas obligatorias (la API genera enlaces a ellas con `PublicBaseUrl`): `/confirm-email?userId&code`, `/reset-password`, `/forgot-password`, `/invite/[token]`, `/register` (si está habilitado) y `/integrations/gmail/callback` (`code`+`state` → `POST /email-import/connect`). Configurar `Cors:AllowedOrigins` y `GmailSettings:RedirectUri` en la API para el nuevo origen.

## 3. Reglas de datos (iguales a las del backend)
- La API devuelve montos como `decimal` (JSON number). En el cliente: **formatear solo con Intl** (`lib/money.ts`), nunca sumar floats para totales que ya da la API; los inputs se parsean a string decimal exacto (9.99 se envía 9.99, nunca 9.9).
- La API guarda UTC y convierte con `ITimeZoneService`; el cliente **no** hace aritmética de zonas horarias. Fechas sin hora (`YYYY-MM-DD`): nunca `new Date('YYYY-MM-DD')` ni `toISOString()`.
- Totales, presupuestos, patrimonio y reportes: usar los endpoints (`/dashboard/*`, `/budgets`, `/reports/*`) — una sola fuente de cálculo. Transferencias y ajustes no cuentan como ingreso/gasto.
- Enums llegan como strings. Filtros con listas son `POST` (`/transactions/search`, `/dashboard/*`, `/reports/*`).
- Adjuntos: metadata en la lista, bytes en `/{id}/content`, subida multipart. PDFs vienen como bytes.
- Mensajes de éxito: header `X-Operation-Message`; errores: ProblemDetails `detail` → mostrar en toast/campo tal cual (ya están en español).

## 4. Rutas
| Demo | Next.js | API principal |
|---|---|---|
| Inicio | `/` | `/dashboard/*`, `/accounts`, `/notifications` |
| Movimientos | `/movimientos` (filtros en query string) | `/transactions/search`, `/transactions`, attachments |
| Página de cuenta | `/cuentas/[id]` | `/accounts/{id}`, `/transactions/search` con cuenta |
| Tarjetas y cuentas | `/cuentas` | `/accounts`, `/card-benefits` |
| Planear | `/planear/presupuestos`, `/planear/metas`, `/planear/recurrentes` | `/budgets`, `/goals`, `/recurring-transactions` |
| Préstamos | `/prestamos`, `/prestamos/[id]` | `/loans` |
| Calendario | `/calendario` | `/calendar` |
| Reportes | `/reportes` | `/reports/*` |
| Configuración | `/configuracion/{categorias,comercios,reglas,beneficios,integraciones,perfil}` | `/categories`, `/merchants`, `/rules`, `/card-benefits`, `/email-import`, `/profile` |
| Importar SMS / bandeja | dentro del formulario y de `/movimientos` | `/text-import`, `/email-import` |

Layout común en `app/(app)/layout.tsx`: sidebar, barra inferior móvil con + central, **panel "Mis cuentas" fijo a la derecha en ≥1280 px** (desfijable, preferencia recordada; drawer en pantallas menores), FAB speed dial, búsqueda ⌘K, notificaciones y selector de tema Claro/Oscuro/Sistema.

## 5. Docker y despliegue
- `MoneyTracker.Web/Dockerfile` (Next `output: 'standalone'`), servicio nuevo `moneytracker-next` en `docker-compose.yml`, publicado solo en loopback (p. ej. `127.0.0.1:8093`) detrás de Traefik, en la misma red que `moneytracker-api`.
- Variables: `MT_API_BASE_URL=http://moneytracker-api:8092`, `SESSION_COOKIE_SECRET` (nunca en el repo; agregar a `.env.example` sin valor).
- Mantener `moneytracker-web` (Blazor) hasta el cambio final de dominio.

## 6. Fases (una rama y un PR por fase)
1. **Base**: crear `MoneyTracker.Web`, tokens/tema, fuente, primitivos de `design/moneytracker-ui/src/ui.jsx` portados a TSX, `lib/money.ts` y `lib/dates.ts` con tests (Vitest).
2. **API y auth**: cliente generado de OpenAPI, BFF (login, OTP, refresh, logout, middleware) y rutas públicas. Probar contra la API local (`http://localhost:5055`).
3. **Layout**: sidebar, barra móvil, panel "Mis cuentas" fijo, FAB, ⌘K, notificaciones, tema.
4. **Movimientos + página de cuenta + formulario de movimiento** (monto primero, categorías con iconos, comercio creable, adjuntos, edición, duplicar, selección múltiple con Deshacer).
5. **Inicio** con datos reales de `/dashboard`.
6. **Planear, Préstamos, Calendario, Reportes, Configuración** (una pantalla por PR).
7. **Gmail OAuth** real con la pantalla de permisos, e importación por SMS.
8. **Docker + Traefik**, prueba en el VPS, y plan para retirar `MoneyTracker.UI`.

En cada fase: `npm run lint && npm run typecheck && npm test`, revisar a 390 px y 1440 px en tema claro y oscuro contra la demo (Playwright), y no tocar el backend salvo lo acordado (CORS, redirect de Gmail). Si falta un endpoint, proponerlo primero siguiendo el checklist de `CLAUDE.md` (servicio → endpoint → tests).

## 7. Selectores con muchas opciones (cuentas y categorías)
Con decenas de cuentas o categorías, las fichas horizontales y la cuadrícula de íconos no sirven. Patrón obligatorio (ver `AccountPick`, `QuickAccs`, `CategoryPick` en `design/moneytracker-ui/src/App.jsx`):
- **Cuenta**: un botón con la cuenta elegida (icono, nombre + últimos 4, saldo, "Cambiar") y debajo 3 accesos rápidos a las más usadas. Al tocarlo se abre un selector con **buscador con foco inmediato** (nombre, banco o últimos 4, sin importar acentos), "Más usadas" (top 4 de los últimos 90 días) y el resto agrupado por tipo (Bancos, Tarjetas, Efectivo, Inversiones) con su saldo. Las cuentas ocultas solo aparecen al buscar.
- **Categoría**: solo **8** en cuadrícula de 2 columnas con nombre completo (las más usadas del tipo; primero la **sugerida** por el comercio y siempre la seleccionada) + botón "Todas las categorías (N)" que abre una lista con buscador, jerarquía padre → hijas, nombres completos y número de usos.
- El conteo de uso sale de los movimientos (idealmente endpoints de uso en `/categories` y `/accounts`; si no existen, proponerlos antes de calcular en el cliente).
- **Filtros y acciones en lote** (Movimientos y página de cuenta): nada de `<select>` nativo. Usar chips-combobox (`CatFilter`, `AccFilter`, `CatAction`, `AccAction` sobre `OptionList` + `ComboShell` en `App.jsx`): popover anclado en escritorio (Radix Popover, alto limitado al espacio disponible) y sheet desde abajo en móvil; buscador con foco inmediato, navegación con ↑ ↓ y Enter, multi-selección con casillas y chips quitables, grupos (Gastos/Ingresos, Bancos/Tarjetas/Efectivo/Inversiones), jerarquía padre → hijas, conteo de movimientos por opción según los demás filtros, saldo por cuenta, "Aplicar (N)" y "Quitar todo". El chip muestra el valor elegido ("Café", "2 categorías") y tiene × para limpiar. Requiere `@radix-ui/react-popover`.
- Mismo patrón para cualquier selector con más de ~8 opciones (comercio, meta, préstamo).

## 8. Prompt inicial para Claude Code
> Lee `docs/UI_REDESIGN.md`, `docs/API.md` y la demo de `design/moneytracker-ui/`. Vamos a crear el frontend nuevo `MoneyTracker.Web` en Next.js + TypeScript consumiendo `MoneyTracker.Api`. Empieza por la **Fase 1**: propón la estructura de carpetas, los paquetes exactos con versión y cómo portarás tokens y primitivos; espera mi OK antes de crear archivos. No modifiques proyectos .NET sin preguntarme.
