// Prueba de punta a punta del capitán: navegador real (Chromium) → puente → Postgres real con el SQL real.
//   NODE_PATH=$(npm root -g) node captain-src/pruebas/e2e.cjs
// Antes: npm run build (en captain-src) para que ../captain esté al día.
const { chromium } = require('playwright')
const { execSync } = require('child_process')
const path = require('path'), zlib = require('zlib'), fs = require('fs')
const { arrancar } = require('./puente.cjs')

const SQL = path.join(__dirname, '../sql'), DB = 'cx_e2e', PUERTO = 8097
const env = { ...process.env, PGHOST: process.env.PGHOST || '/tmp', PGPORT: process.env.PGPORT || '54329', PGUSER: process.env.PGUSER || 'postgres', PGOPTIONS: '-c client_min_messages=warning' }
const psql = (db, args) => execSync(`psql -q -v ON_ERROR_STOP=1 -d ${db} ${args}`, { env, encoding: 'utf8' })
const OUT = path.join(process.env.TMPDIR || '/tmp', 'cx-e2e'); fs.mkdirSync(OUT, { recursive: true })

let ok = 0, mal = 0
const chk = (n, c, extra = '') => { if (c) { ok++; console.log('  ok   ' + n) } else { mal++; console.log('  FALLA ' + n + (extra ? ' → ' + extra : '')) } }

function png(w = 160, h = 120) {
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0 }
  const ch = (tipo, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(tipo), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = x * 255 / w; raw[o + 1] = y * 255 / h; raw[o + 2] = 160 } }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))])
}

;(async () => {
  // 1. base de datos limpia con el SQL real + el evento demo
  psql('postgres', `-c "drop database if exists ${DB}" -c "create database ${DB}"`)
  for (const f of ['tests/00_shim_supabase', '001_esquema', '002_seguridad', '003_capitan', '004_operador', '005_storage', '006_biblioteca']) psql(DB, `-f ${SQL}/${f}.sql`)
  const salida = execSync(`psql -At -F'|' -v ON_ERROR_STOP=1 -d ${DB} -f ${SQL}/007_demo.sql`, { env, encoding: 'utf8' }).trim().split('\n').map((l) => l.split('|'))
  const tokens = Object.fromEntries(salida.filter((r) => /^\d+$/.test(r[0])).map((r) => [r[0], r[1]]))
  chk('el demo genera 10 tokens', Object.keys(tokens).length === 10)
  const q = (sql) => psql(DB, `-At -c "${sql.replace(/"/g, '\\"')}"`).trim()

  const puente = await arrancar({ puerto: PUERTO, db: DB, raiz: path.join(__dirname, '../..') })
  const URL = (m, t) => `http://127.0.0.1:${PUERTO}/captain/#/demo/m/${m}${t ? '/' + t : ''}`
  const browser = await chromium.launch()
  const problemas = []
  const nueva = async (opts = {}) => {
    const ctx = await browser.newContext({ locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', ...opts })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => problemas.push('pageerror: ' + e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problemas.push('console: ' + m.text()) })
    await ctx.addInitScript(() => { document.addEventListener('securitypolicyviolation', (e) => (window.__csp = (window.__csp || []).concat(e.violatedDirective + ' ' + e.blockedURI))) })
    return { ctx, page }
  }
  const tel = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }

  // ───────────── capitán de la mesa 1, teléfono ─────────────
  const { ctx, page } = await nueva(tel)
  await page.goto(URL(1, tokens['1']))
  await page.getByText('Tenemos una misión').waitFor({ timeout: 8000 })
  chk('revelación: texto inicial', true)
  await page.waitForFunction(() => !location.hash.includes('/m/1/'), null, { timeout: 5000 }).catch(() => {})
  chk('el token se saca de la barra de direcciones', !page.url().includes(tokens['1']), page.url())
  chk('la sesión se guarda en el teléfono (no el token)', await page.evaluate((t) => Object.entries(localStorage).some(([k, v]) => k.startsWith('cx.s.') && v.length > 60) && !JSON.stringify(localStorage).includes(t), tokens['1']))
  await page.screenshot({ path: OUT + '/01-revelacion.png' })
  await page.getByRole('button', { name: /descubrir mi misión/i }).click()
  await page.waitForTimeout(1200); await page.screenshot({ path: OUT + '/02-abriendo.png' })
  await page.getByText(/Felicitaciones/i).waitFor({ timeout: 8000 })
  chk('felicitaciones con nombre y mesa', (await page.textContent('body')).includes('MESA 01') || /mesa 01/i.test(await page.textContent('body')))
  await page.screenshot({ path: OUT + '/03-felicitaciones.png' })
  chk('registró el primer acceso', q(`select count(*) from cx_teams where table_number=1 and first_access_at is not null`) === '1')
  await page.getByRole('button', { name: /acepto la misión/i }).click()
  await page.getByText('Armá tu equipo').waitFor({ timeout: 8000 })
  chk('aceptó: queda registrado', q(`select count(*) from cx_teams where table_number=1 and accepted_at is not null`) === '1')
  // equipo
  await page.getByPlaceholder('Ej: Martín').fill('Martín')
  const sig = page.getByRole('button', { name: 'Siguiente' })
  chk('no deja seguir sin nombre de equipo', await sig.isDisabled())
  await page.getByPlaceholder('Ej: Los Invencibles').fill('Los Invencibles')
  await sig.click(); await page.getByText('Emblema').waitFor()
  await page.getByRole('button', { name: 'crown' }).click(); await page.getByRole('button', { name: '#a855f7' }).click()
  await page.screenshot({ path: OUT + '/04-equipo.png' })
  await sig.click(); await page.getByPlaceholder(/nadie nos frena/).fill('¡Mesa 1, nadie nos frena!')
  await page.getByRole('button', { name: /entrar a la misión/i }).click()
  await page.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 8000 })
  chk('llegó al tablero con nombre del equipo', (await page.textContent('header')).includes('Los Invencibles'))
  chk('equipo guardado en la base', q(`select team_name||'|'||avatar||'|'||color from cx_teams where table_number=1`) === 'Los Invencibles|crown|#a855f7')
  await page.waitForTimeout(900); await page.screenshot({ path: OUT + '/05-tablero.png' })

  // refrescar no pierde nada
  await page.reload(); await page.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 8000 })
  chk('al actualizar la página sigue adentro (sin QR)', (await page.textContent('header')).includes('Los Invencibles'))

  // misiones
  await page.getByRole('button', { name: 'Misiones', exact: true }).click()
  await page.getByText('Trivia: ¿cuántos años cumple?').waitFor()
  chk('lista: 10 misiones del evento', (await page.locator('main ul > li').count()) === 10)
  chk('la programada y la encadenada están bloqueadas', (await page.locator('main li', { hasText: 'Bloqueada' }).count()) === 2)
  await page.screenshot({ path: OUT + '/06-misiones.png' })
  await page.getByText('Trivia: ¿cuántos años cumple?').click()
  await page.getByText('¿Cuántos años cumple la homenajeada?').waitFor()
  chk('la trivia no trae la respuesta correcta al teléfono', !(await page.content()).includes('"correcta"'))
  await page.getByRole('button', { name: /^B/ }).click(); await page.getByRole('button', { name: 'Responder' }).click()
  await page.getByText('+100 puntos').first().waitFor({ timeout: 8000 })
  chk('trivia correcta: +100 en pantalla', true)
  chk('puntos en el libro: 100', q(`select coalesce(sum(amount),0) from cx_points p join cx_teams t on t.id=p.team_id where t.table_number=1`) === '100')
  await page.screenshot({ path: OUT + '/07-puntos.png' })
  await page.getByRole('button', { name: 'Seguir' }).click()

  // código: primero mal, después bien
  await page.getByText('La palabra oculta').click()
  await page.locator('input').first().fill('hola'); await page.getByRole('button', { name: 'Probar' }).click()
  await page.getByRole('heading',{name:'Respuesta incorrecta'}).waitFor({ timeout: 8000 })
  chk('código incorrecto: avisa y cuenta intentos', (await page.textContent('body')).includes('Te quedan 4 intento'))
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await page.getByRole('heading', { name: 'La palabra oculta' }).waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(400)
  if (!(await page.locator('input').count())) await page.locator('main li', { hasText: 'La palabra oculta' }).click()
  await page.locator('input').first().fill('  CAPITÁN '); await page.getByRole('button', { name: 'Probar' }).click()
  await page.getByText('+150 puntos').first().waitFor({ timeout: 8000 })
  chk('código correcto (con acento y mayúsculas): +150', true)
  await page.getByRole('button', { name: 'Seguir' }).click(); await page.waitForTimeout(600)
  chk('se desbloqueó la contraseña final', (await page.locator('main li', { hasText: 'La contraseña final' }).textContent()).includes('Disponible'))

  // texto → queda pendiente
  await page.getByText('Descríbanlo en tres palabras').click()
  await page.locator('textarea').fill('Alegre, brillante y única'); await page.getByRole('button', { name: 'Enviar', exact: true }).click()
  await page.getByText('¡Enviada!').first().waitFor({ timeout: 8000 })
  chk('texto: queda pendiente de aprobación', q(`select count(*) from cx_mission_submissions where status='pendiente'`) === '1')
  await page.getByRole('button', { name: 'Seguir' }).click()

  // foto: subir de verdad al depósito privado
  await page.getByText('Selfie con toda la mesa').click()
  const chooser = page.locator('input[type=file]').nth(1)
  await chooser.setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: png() })
  await page.locator('img[alt="Vista previa"]').waitFor({ timeout: 8000 })
  const enviar = page.getByRole('button', { name: /enviar misión/i })
  chk('no se puede subir sin aceptar el consentimiento', await enviar.isDisabled())
  await page.getByRole('checkbox').check(); await enviar.click()
  await page.getByText('¡Enviada!').first().waitFor({ timeout: 15000 })
  chk('foto: archivo en el depósito y registrado', q(`select status||'|'||moderation_status||'|'||screen_ok from cx_media`) === 'subido|pendiente|false' && q(`select count(*) from storage.objects where bucket_id='cx-media'`) === '1')
  chk('foto: ruta bajo evento/mesa', /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/.test(q(`select storage_path from cx_media`)))
  await page.getByRole('button', { name: 'Seguir' }).click()

  // el operador aprueba (llamada real a la función con el rol de un DJ)
  q(`insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000d1','dj@e2e.test') on conflict do nothing`)
  q(`insert into cx_memberships(event_id,user_id,role) select id,'00000000-0000-0000-0000-0000000000d1','dj' from cx_events where slug='demo' on conflict do nothing`)
  const sub = q(`select id from cx_mission_submissions s where status='pendiente' and exists (select 1 from cx_media m where m.submission_id=s.id)`)
  psql(DB, `-c "set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',false); select public.cx_revisar_envio('${sub}', true, null)" -o /dev/null`)
  await page.reload(); await page.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 8000 })
  await page.getByRole('button', { name: 'Inicio', exact: true }).click(); await page.waitForTimeout(1500)
  chk('tras la aprobación: 350 puntos en el tablero', (await page.textContent('main')).replace(/\s/g, '').includes('350'), (await page.textContent('main')).slice(0, 120))
  chk('aviso de puntos recibido', q(`select count(*) from cx_notifications where type='puntos'`) !== '0')
  await page.screenshot({ path: OUT + '/08-inicio-final.png' })
  await page.getByRole('button', { name: 'Ranking', exact: true }).click(); await page.waitForTimeout(600)
  chk('ranking visible con la mesa propia', (await page.textContent('main')).includes('Los Invencibles'))
  await page.screenshot({ path: OUT + '/09-ranking.png' })

  // sin conexión: aviso y recuperación
  await ctx.setOffline(true); await page.evaluate(() => dispatchEvent(new Event('offline')))
  await page.getByText(/Sin conexión estable/).waitFor({ timeout: 5000 })
  chk('sin internet: muestra el aviso y no se rompe', true)
  await ctx.setOffline(false); await page.evaluate(() => dispatchEvent(new Event('online')))
  await page.getByText(/Sin conexión estable/).waitFor({ state: 'detached', timeout: 12000 })
  chk('vuelve la conexión: el aviso desaparece solo', true)

  // pausa del evento: el capitán ve el aviso y no puede enviar
  q(`update cx_events set status='pausado' where slug='demo'`)
  await page.reload(); await page.getByText(/en pausa/).first().waitFor({ timeout: 8000 })
  chk('evento pausado: se avisa en el tablero', true)
  q(`update cx_events set status='activo' where slug='demo'`)
  chk('sin errores de consola ni de CSP en todo el recorrido', problemas.length === 0 && !(await page.evaluate(() => window.__csp)), problemas.concat(await page.evaluate(() => window.__csp || [])).join(' | '))

  // QR revocado: la próxima carga ya no entra
  q(`update cx_captain_sessions set revoked_at=now()`); q(`update cx_team_access_tokens set revoked_at=now()`)
  await page.reload(); await page.getByText(/sesión venció|No pudimos abrir/).first().waitFor({ timeout: 8000 })
  chk('sesión/QR revocado: pantalla clara, sin datos', !(await page.textContent('body')).includes('Los Invencibles'))
  await ctx.close()
  q(`update cx_team_access_tokens set revoked_at=null`); q(`update cx_captain_sessions set revoked_at=null`)

  // ───────────── otros casos ─────────────
  { const { ctx: c2, page: p2 } = await nueva(tel)
    await p2.goto(URL(2, 'a'.repeat(64))); await p2.getByText(/enlace no es válido/).waitFor({ timeout: 8000 })
    chk('token falso: mensaje claro', true)
    await p2.goto(URL(3, tokens['2'])); await p2.waitForTimeout(1500)
    chk('token de OTRA mesa en la dirección: no entra', (await p2.textContent('body')).includes('enlace no es válido'))
    await p2.goto(`http://127.0.0.1:${PUERTO}/captain/#/otra-fiesta/m/2/${tokens['2']}`); await p2.waitForTimeout(1500)
    chk('token de otro evento: no entra', (await p2.textContent('body')).includes('enlace no es válido'))
    await c2.close() }

  { // pantalla chica (iPhone SE) y escritorio: sin desbordes
    for (const [n, v] of [['se', { width: 320, height: 568 }], ['escritorio', { width: 1440, height: 900 }]]) {
      const { ctx: c3, page: p3 } = await nueva({ viewport: v, deviceScaleFactor: 1, isMobile: n === 'se', hasTouch: n === 'se' })
      await p3.goto(URL(4, tokens['4'])); await p3.getByRole('button', { name: /descubrir/i }).waitFor()
      chk(`${n}: la revelación entra sin scroll lateral`, await p3.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await p3.screenshot({ path: `${OUT}/10-${n}-revelacion.png` })
      await p3.getByRole('button', { name: /descubrir/i }).click(); await p3.getByRole('button', { name: /acepto/i }).waitFor({ timeout: 8000 })
      chk(`${n}: la bienvenida entra sin scroll lateral`, await p3.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await p3.screenshot({ path: `${OUT}/11-${n}-bienvenida.png` }); await c3.close() }
  }
  { // menos movimiento: la revelación igual avanza
    const { ctx: c4, page: p4 } = await nueva({ ...tel, reducedMotion: 'reduce' })
    await p4.goto(URL(5, tokens['5'])); await p4.getByRole('button', { name: /descubrir/i }).click()
    await p4.getByRole('button', { name: /acepto/i }).waitFor({ timeout: 4000 }); chk('"menos movimiento": pasa de la revelación en menos de 4 s', true); await c4.close() }
  { // variantes de revelación (las 4 plantillas) sin errores
    for (const [tema, mesa] of [['neon', 6], ['disco', 7], ['agent', 8], ['wedding', 9]]) {
      q(`update cx_events set theme_id='${tema}' where slug='demo'`)
      const { ctx: c5, page: p5 } = await nueva(tel)
      await p5.goto(URL(mesa, tokens[String(mesa)])); await p5.getByRole('button', { name: /descubrir/i }).waitFor({ timeout: 8000 }); await p5.waitForTimeout(700)
      await p5.screenshot({ path: `${OUT}/12-reveal-${tema}.png` })
      await p5.getByRole('button', { name: /descubrir/i }).click(); await p5.waitForTimeout(1600); await p5.screenshot({ path: `${OUT}/12-reveal-${tema}-abre.png` })
      await p5.getByRole('button', { name: /acepto/i }).waitFor({ timeout: 8000 }); chk(`plantilla ${tema}: la revelación completa y pasa a la bienvenida`, true); await c5.close() }
  }
  chk('ninguna llamada del navegador falló en el servidor por error inesperado', !puente.log.some((l) => l.error && !/sesion|violat|not-null/i.test(l.error)), JSON.stringify(puente.log.filter((l) => l.error).slice(0, 3)))
  chk('sin errores de JavaScript en ninguna pantalla', problemas.length === 0, problemas.join(' | '))

  await browser.close(); await puente.cerrar()
  console.log(`\nRESULTADO e2e: ${ok} ok, ${mal} con falla  (capturas en ${OUT})`)
  process.exit(mal ? 1 : 0)
})().catch((e) => { console.error('ERROR e2e:', e); process.exit(2) })
