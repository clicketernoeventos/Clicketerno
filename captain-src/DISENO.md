# Captain Experience by Click Eterno — diseño de la Fase 1

## Dónde vive
- Fuente (no se publica): `captain-src/` (React 19 + TS + Vite + Tailwind v4 + motion). SQL en `captain-src/sql/` (001–007).
- Build **commiteado** en `captain/` (Cloudflare no corre build): `cd captain-src && npm ci && npm run build`. Es la única excepción a "sin build" del repo.
- Config pública: `captain/config.js` (`supabaseUrl`, `supabaseAnonKey`). Hoy vacíos: hasta que se carguen, la app avisa que falta configurar.
- Rutas por hash (el token nunca viaja al servidor ni a logs; se saca de la barra al canjear):
  - Capitán: `/captain/#/<slug>/m/<mesa>/<token>`
  - Admin/DJ: `/captain/#/admin`

## Seguridad (resumen)
- Capitán sin cuenta: solo funciones `cx_*` `security definer` que validan la sesión (token de 244 bits guardado como hash sha256). `anon` no tiene grants ni políticas sobre ninguna tabla.
- RLS en todas las tablas; `authenticated` solo por membresía (cliente/dj/operador) o superadmin.
- Puntos: libro `cx_points` solo-append (trigger lo hace inmutable), único por (mesa, misión) + clave de idempotencia.
- Eventos aislados por claves compuestas `(event_id, id)`. Respuestas correctas en `cx_mission_keys` (solo superadmin). Tiempo límite y horarios decididos en el servidor.
- Fotos: bucket privado `cx-media`, subida solo a rutas reservadas por el servidor, nacen sin permiso de pantalla.
- Límite de intentos por IP (canje y respuestas).

## Pruebas
- `bash captain-src/sql/tests/correr.sh` → 168 pruebas contra Postgres real (aislamiento, QR revocado, duplicados, tiempo límite, fotos privadas, rate limit, idempotencia del SQL).
- `NODE_PATH=$(npm root -g) node captain-src/pruebas/admin.cjs` → 50 comprobaciones del panel: ingreso, asistente, QR (PNG/SVG/PDF), aprobar/rechazar con foto privada, puntos, avisos, misiones, ajustes, accesos, DJ limitado a su evento, finalizar.
- `NODE_PATH=$(npm root -g) node captain-src/pruebas/e2e.cjs` → 45 comprobaciones en Chromium contra un puente local a Postgres real (revelación, equipo, misiones, foto subida, aprobación, ranking, offline, pausa, QR revocado, 4 plantillas, 320 px/escritorio, menos movimiento, CSP real).
- Las dos corren contra el **PostgREST oficial** en Docker (`pruebas/banco.cjs`, necesita `dockerd` y Postgres local en 54329). El puente solo simula el login y el depósito de fotos.

## Marca
Admin y portada: marca nueva (Bricolage 800 condensado + Instrument Serif + Hanken, logo oficial desde `/iconos/`, tinta/celeste/ámbar). La cara del capitán es la de **cada plantilla/fiesta** (como las tarjetas); de Click Eterno lleva solo la firma chica del pie con el logo.

## Hecho en Fase 1
Base + seguridad, login admin, asistente de evento (5 pasos), mesas y QR (PNG/SVG/PDF A4), revelación animada (4 variantes), bienvenida, equipo, tablero (inicio/misiones/ranking/equipo), misiones (foto, video, texto, opción, número, código, animador, confirmación, prerrequisitos, tiempo, programadas), carga de fotos con consentimiento, aprobación, puntos, ranking (siempre/solo DJ/oculto), panel de operación (aprobar, ajustar puntos, avisos, estados), accesos por email, 3 paquetes, 6 temas, 35 misiones, evento demo.

## NO implementado (Fases 2–4)
Foto grupal del equipo · pestaña Juegos (trivia grupal, ruleta, sorpresa, bingo, batalla musical, caja fuerte, votaciones) · escáner de QR (hoy se escribe el código) · Realtime (hoy sondeo cada 15 s) · pantalla LED y escenas · premiación animada · panel del cliente · duplicar evento · estadísticas y exportaciones · insignias/poderes · ZIP de recuerdos y limpieza por retención · PWA · pagos, reventa y marca blanca.
No probado: Safari de iPhone real.

## Poner en marcha
1. Proyecto Supabase **nuevo** (recomendado, aparte del muro/rollo).
2. SQL Editor: correr `001` → `007` en orden (el 007 devuelve los 10 tokens del demo una sola vez).
3. Auth: crear tu usuario y `update cx_profiles set global_role='superadmin' where id=(select id from auth.users where email='TU_EMAIL');`
4. `captain/config.js` con URL y anon key; sumar el host a `connect-src`, `img-src` y `media-src` en `_headers`.
5. Si `005` avisa "PENDIENTE": crear las políticas de `cx-media` a mano.
