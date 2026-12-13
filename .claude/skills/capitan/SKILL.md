---
name: capitan
description: Captain Experience by Click Eterno (/captain) — el juego por mesas donde cada mesa es un equipo con un capitán que entra por QR: misiones, trivia, ruleta, memotest, fotos, ranking, niveles, logros, cofres y monedas. Usala cuando el dueño diga /capitan, "capitán", "Captain", "las misiones de las mesas", pida armar el juego para una fiesta, la muestra para vender, cambiar misiones, temas o QR, o tocar el panel de /captain/#/admin.
---

# Captain Experience (`/captain`)

Producto propio, aparte de las tarjetas. **Antes de tocar nada leé
`PROYECTO.md` → "Captain Experience" y `captain-src/DISENO.md`.** Valen
todas las reglas de `CLAUDE.md` (publicar de corrido, SQL pegado en el
chat, nada inventado, ninguna clave en el repo).

## Qué es (en una línea para el dueño)

Cada mesa tiene un QR. El capitán lo escanea, abre un sobre ("Tenemos una
misión para vos"), acepta, arma su equipo (nombre, emblema, color,
grito) y juega misiones toda la noche. Suma puntos, sube de nivel, gana
logros y compite en un ranking en vivo. El animador aprueba fotos y
videos desde el panel.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Lo que se publica (ya armado) | `captain/` (se commitea; Cloudflare no compila nada) |
| El código fuente (React + TS + Vite + Tailwind) | `captain-src/src/` (no se publica: está en `.assetsignore`) |
| Pantallas del capitán | `src/captain/`: `Reveal` (sobre), `Bienvenida`, `Equipo`, `Tablero` (inicio, misiones, ranking, equipo), `Mision` (detalle y formularios), `Juegos` (trivia, ruleta, memotest), `Recompensas` (monedas, cofres, logros, nivel, ranking) |
| Panel de administración | `src/admin/` (`Asistente` crea eventos; `Evento` con pestañas Operación, Mesas y QR, Misiones, Ajustes) |
| La muestra para vender | `src/lib/muestra.ts` (simulador sin base) |
| Base de datos (Supabase `kscqsaeyuvdkqwgqdxfd`) | `captain-src/sql/001…007` + `sql/tests/` |
| Dirección y clave pública | `captain-src/public/config.js` (la clave `sb_publishable_…` es pública; la secreta NUNCA) |
| Pruebas | `captain-src/pruebas/` |

## Las direcciones

- Panel: `https://clicketerno.com.ar/captain/#/admin` (entra
  Clicketernoeventos@gmail.com, superadmin).
- Capitán: `https://clicketerno.com.ar/captain/#/<evento>/m/<mesa>/<código>`
  (es lo que lleva cada QR; el código desaparece de la barra al entrar).
- **Muestra para vender**: `https://clicketerno.com.ar/captain/#/muestra`.
- Evento de prueba en la base: `demo`, mesas 1 a 10 (la 10 la usamos
  nosotros). No regenerar sus QR: se invalidan los 10 links.

## Armar el juego para una fiesta (pasos)

1. **Pedir los datos** (no inventar ninguno): nombre de la fiesta, quién
   festeja, tipo (XV, casamiento, cumple, empresa), fecha, cuántas mesas,
   nombres de los capitanes (opcional), tema visual, y **5 preguntas de
   trivia con su respuesta** si se quiere trivia. Lo que falta va a
   "Pendiente" de `PROYECTO.md`.
2. **Crearlo desde el panel** (el dueño o yo con su sesión): "Nuevo
   evento", asistente de 5 pasos: datos → paquete y tema → mesas y
   capitanes → misiones de la biblioteca → revisar y crear. El evento
   queda "programado".
3. **Mesas y QR**: "Generar QR" → baja las tarjetas en PNG, SVG o PDF
   para imprimir. Los códigos quedan guardados **solo en esa pestaña del
   navegador**: si se cierra, hay que regenerarlos y los anteriores dejan
   de andar.
4. **Misiones**: sumar o editar las de la biblioteca (foto, video, texto,
   opción, número, código secreto, QR de otra mesa, confirmación del
   animador). Puntos, dificultad, intentos, tiempo y si las aprueba el
   animador.
5. **Ajustes**: tema, textos (el de la tarjeta del QR, la misión de
   bienvenida), ranking (siempre, al final, oculto), funciones.
6. **Probar** con "Probar como capitán" (abre la mesa 1 con su código).
7. **Acceso del DJ / animador**: desde Ajustes; entra al panel y solo ve
   ese evento (Operación: aprobar o rechazar, avisos, sumar puntos,
   pausar y reanudar, finalizar).
8. **La noche de la fiesta**: el evento pasa a "activo"; al terminar,
   "finalizado" (los capitanes ven "Misión cumplida" con su puesto).

## La muestra (`#/muestra`)

- "Los XV de Lola" (Lola es la de `lola15/`, la muestra; **nunca** datos
  de un cliente real). Trivia con las preguntas de `lola15`.
- No toca la base: todo pasa en el teléfono y cada vez que se abre el
  link arranca de cero (sobre incluido). Sonidos prendidos de entrada.
- Simula lo que hace el animador: aprueba fotos, videos y retos a los
  7 s; la misión relámpago llega a los 45 s; 8 mesas rivales suman solas.
- Tiene cartel "¿Lo querés en tu fiesta?" con WhatsApp (341 250-6451) y,
  en Equipo, "Ver cómo termina la noche" y "Empezar la muestra de nuevo".
- Para cambiar contenido: `src/lib/muestra.ts` (`HOMENAJEADA`,
  `MISIONES`, `RIVALES`, `TEMA`). Una muestra para otro tipo de fiesta =
  otra lista de misiones con otro nombre de ejemplo, nunca uno real.
- Texto para mandarla (un link nunca va pelado): *"¡Hola! Te comparto
  cómo vive la fiesta el capitán de cada mesa con Captain Experience.
  Abrilo desde el celular y jugá como si estuvieras en tu fiesta 👇"* y
  el link abajo.

## Lo que existe solo en la muestra (Fase 2 pendiente)

Trivia con reloj (`quiz`), ruleta de retos (`ruleta`), memotest y
cofres sorpresa. Para usarlos en una fiesta real hay que sumarlos a la
base: tipos de misión nuevos en `cx_enviar` (que el servidor corrija y
puntúe), las preguntas en `ajustes` sin la respuesta a la vista, y los
cofres en una tabla con su función. SQL nuevo → `008_…sql`, pegado en el
chat por partes. Monedas, logros, niveles, ranking y festejos ya andan
en fiestas reales.

## Diseño y movimiento

- La cara del capitán es la del **tema de la fiesta** (variables CSS);
  la marca Click Eterno va solo en la firma chica ("Captain Experience
  by"). El panel y la página de entrada usan la marca nueva (`/marca`).
- Recompensas: monedas que vuelan al contador de arriba, "+N" grande al
  cumplir, logros con medalla, cofres (tocar 3 veces), aviso "#N" al
  pasar mesas, fuegos al subir de nivel. **Los festejos grandes esperan
  a que se cierre la misión abierta** (nunca cortan un juego) y van por
  `createPortal` al `body` (un `filter`/`transform` de un padre corre lo
  `fixed`).
- La hoja de misión se arrastra **solo desde la manija** (si no, en
  iPhone no se puede deslizar el contenido).
- El sobre es 2D a propósito (la vuelta 3D de un SVG se ve mal en iPhone).
- Todo se apaga con "menos movimiento".

## Cambiar algo del código

    cd captain-src && npx tsc --noEmit && npx vite build    # arma captain/

`emptyOutDir` está en `false`: los archivos de versiones anteriores se
quedan (un teléfono con la página vieja abierta los sigue pidiendo).

## Probar (solo lo que toca el cambio, una vez, al final)

- Muestra (no necesita base):
  `python3 pruebas/servidor.py 8099` en segundo plano y
  `NODE_PATH=$(npm root -g) node captain-src/pruebas/muestra.cjs http://127.0.0.1:8099 <foto.jpg>`
  (19 controles). Contra lo publicado: misma línea con `https://clicketerno.com.ar`.
- Capitán real y panel (base de prueba local): Postgres 16 en
  `/var/tmp/pgcx` (`pg_ctl … -o '-p 54329 -k /tmp' start`, como
  `postgres`), `dockerd &` y PostgREST en Docker; después
  `node captain-src/pruebas/e2e.cjs` (45) y `admin.cjs` (51).
- SQL: `bash captain-src/sql/tests/correr.sh` (168).
- En vivo con una mesa del demo: `CX_MESA=10 CX_TOKEN=… node captain-src/pruebas/vivo.cjs`.
- Mirar las capturas, no solo el "ok": una vez pasó todo verde con la
  página sin estilos.

## Publicar

Como dice `CLAUDE.md`: rama `claude/captain-<tema>-<número>` desde
`origin/main` (si la PR anterior ya se mergeó, rama nueva), commit en
castellano, PR, squash, esperar "Workers Builds" en *success* y verificar
que `clicketerno.com.ar/captain/` sirva el mismo `assets/index-….js` que
`captain/index.html`. Al final, apagar Postgres, Docker y el servidor.

## Lo que nunca

- Pedir o escribir la clave secreta (service_role) de Supabase.
- Tocar políticas de la base de otros proyectos, `app.html` o el WhatsApp.
- Datos reales de un cliente en la muestra o en pruebas.
- Regenerar los QR de un evento que ya se imprimió.

## Pendientes conocidos

- Probar en un iPhone de verdad con Safari.
- Fase 2: trivia, ruleta, memotest y cofres en la base; pantalla LED;
  premios; panel simple para la familia (el de ahora es para el
  animador); estadísticas.
- El ingreso al panel con la contraseña falló una vez: revisar en
  Supabase si el email está confirmado (Authentication → Users).
