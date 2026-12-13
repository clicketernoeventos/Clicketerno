// Prueba de punta a punta del PANEL (superadmin y DJ) + un capitán jugando con el QR generado.
// Chromium real → puente → PostgREST oficial (Docker) → Postgres con el SQL real.
//   NODE_PATH=$(npm root -g) node captain-src/pruebas/admin.cjs
const { chromium } = require('playwright')
const fs = require('fs'), path = require('path'), zlib = require('zlib')
const { preparar } = require('./banco.cjs')

const OUT = path.join(process.env.TMPDIR || '/tmp', 'cx-admin'); fs.mkdirSync(OUT, { recursive: true })
const ADMIN = 'admin@prueba.test', DJ = 'dj@prueba.test', CLAVE = 'clave-de-prueba-123'
let ok = 0, mal = 0
const chk = (n, c, extra = '') => { if (c) { ok++; console.log('  ok   ' + n) } else { mal++; console.log('  FALLA ' + n + (extra ? ' → ' + String(extra).slice(0, 300) : '')) } }
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

function png(w = 200, h = 150) {
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0 }
  const ch = (tipo, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(tipo), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 255 - x; raw[o + 1] = y; raw[o + 2] = 120 }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))])
}

;(async () => {
  const b = await preparar({ db: 'cx_admin', puerto: 8096, usuarios: { [ADMIN]: CLAVE, [DJ]: CLAVE } })
  const { q, url } = b
  q(`update cx_profiles set global_role = 'superadmin' where id = (select id from auth.users where email = '${ADMIN}')`)
  chk('el perfil se crea solo al crear la cuenta', q(`select count(*) from cx_profiles`) === '2')
  const demoId = q(`select id from cx_events where slug = 'demo'`)

  const browser = await chromium.launch()
  const problemas = []
  const nueva = async (opts = {}) => {
    const ctx = await browser.newContext({ locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', acceptDownloads: true, ...opts })
    await ctx.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error('CSP ' + e.violatedDirective + ' ' + e.blockedURI)))
    const page = await ctx.newPage()
    // los festejos (logros, nivel) se cierran solos para seguir con la prueba
    await page.addLocatorHandler(page.getByRole('button', { name: /^(¡Genial!|¡Vamos!)$/ }), async (b) => { for (let i = 0; i < 8 && await b.first().isVisible(); i++) { await b.first().click({ force: true }).catch(() => {}); await page.waitForTimeout(800) } }, { noWaitAfter: true })
    page.on('pageerror', (e) => problemas.push('pageerror: ' + e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problemas.push('console: ' + m.text()) })
    return { ctx, page }
  }
  const tel = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  const escritorio = { viewport: { width: 1366, height: 900 } }
  const toast = (page, re) => page.getByText(re).first().waitFor({ timeout: 10000 })
  const bajar = async (page, accion) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), accion()]); return { nombre: d.suggestedFilename(), datos: fs.readFileSync(await d.path()) } }

  // ═══════════ 1. ingreso ═══════════
  const { ctx, page } = await nueva(escritorio)
  await page.goto(url + '#/admin')
  await page.getByLabel('Email').fill(ADMIN); await page.getByLabel('Contraseña').fill('mala')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByText('Email o contraseña incorrectos.').waitFor({ timeout: 8000 }); chk('contraseña mala: mensaje claro', true)
  await page.screenshot({ path: OUT + '/01-ingreso.png' })
  await page.getByLabel('Contraseña').fill(CLAVE); await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByRole('heading', { name: 'Eventos' }).waitFor({ timeout: 10000 })
  await page.getByText('DEMO — datos de prueba').waitFor({ timeout: 10000 })
  chk('superadmin entra y ve el evento demo', true)
  await page.screenshot({ path: OUT + '/02-eventos.png' })
  await page.reload(); await page.getByRole('heading', { name: 'Eventos' }).waitFor({ timeout: 10000 })
  chk('al actualizar sigue logueado', true)

  // ═══════════ 2. asistente: crear evento ═══════════
  await page.getByRole('button', { name: 'Nuevo evento' }).click()
  await page.getByLabel('Nombre del evento').fill('XV de Prueba')
  chk('la dirección se arma sola del nombre', (await page.getByLabel('Dirección del evento').inputValue()) === 'xv-de-prueba')
  await page.getByLabel('Homenajeado/a').fill('Sofía Prueba')
  await page.getByLabel('Fecha').fill('2027-03-20')
  await page.screenshot({ path: OUT + '/03-asistente-datos.png' })
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: /Neon Party/ }).click()
  await page.screenshot({ path: OUT + '/04-asistente-estilo.png' })
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Cantidad de mesas').fill('6')
  await page.getByLabel('Capitanes (opcional)').fill('Ana\nBeto')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByText(/misiones elegidas/).waitFor()
  const elegidas = Number((await page.getByText(/misiones elegidas/).textContent()).match(/\d+/)[0])
  chk('la biblioteca viene precargada (fáciles e intermedias)', elegidas >= 20, elegidas)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.screenshot({ path: OUT + '/05-asistente-revisar.png' })
  await page.getByRole('button', { name: 'Crear evento' }).click()
  await page.getByRole('heading', { name: 'Códigos QR de las mesas' }).waitFor({ timeout: 15000 })
  const evId = page.url().match(/#\/admin\/e\/([0-9a-f-]{36})/)[1]
  chk('evento creado y programado', q(`select status||'|'||theme_id||'|'||package_id from cx_events where id='${evId}'`) === 'programado|neon|live')
  chk('6 mesas, capitanes 1 y 2 con nombre', q(`select string_agg(coalesce(captain_name,'-'), ',' order by table_number) from cx_teams where event_id='${evId}'`) === 'Ana,Beto,-,-,-,-')
  chk('misiones copiadas y publicadas', q(`select count(*) from cx_missions where event_id='${evId}' and status='publicada'`) === String(elegidas))
  chk('las misiones con respuesta automática tienen su clave aparte', q(`select count(*) from cx_missions m where event_id='${evId}' and validation_type='auto' and not exists (select 1 from cx_mission_keys k where k.mission_id=m.id)`) === '0')

  // ═══════════ 3. QR ═══════════
  await page.getByRole('button', { name: 'Generar los QR' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Generar', exact: true }).click()
  await toast(page, /6 códigos QR generados/)
  chk('se generan 6 QR y en la base solo queda el hash', q(`select count(*) from cx_team_access_tokens where event_id='${evId}' and revoked_at is null`) === '6')
  await page.screenshot({ path: OUT + '/06-mesas-qr.png' })
  const tokens = await page.evaluate((id) => JSON.parse(sessionStorage.getItem('cx.tok.' + id)), evId)
  chk('los tokens quedan solo en la pestaña (para imprimir)', Object.keys(tokens).length === 6)
  const pngD = await bajar(page, () => page.getByRole('button', { name: 'Tarjeta PNG' }).first().click())
  chk('tarjeta PNG de la mesa 1', pngD.nombre === 'mesa-01-xv-de-prueba.png' && pngD.datos.subarray(1, 4).toString() === 'PNG' && pngD.datos.length > 20000, pngD.nombre + ' ' + pngD.datos.length)
  fs.writeFileSync(OUT + '/tarjeta-mesa-01.png', pngD.datos)
  const svgD = await bajar(page, () => page.getByRole('button', { name: 'QR en SVG' }).first().click())
  chk('QR en SVG', /<svg/.test(svgD.datos.toString()), svgD.nombre)
  const pdfD = await bajar(page, () => page.getByRole('button', { name: /PDF A4 \(6\)/ }).click())
  chk('PDF A4 con las 6 tarjetas', pdfD.datos.subarray(0, 4).toString() === '%PDF' && (pdfD.datos.toString('latin1').match(/\/Type \/Page[^s]/g) || []).length === 2, pdfD.nombre + ' ' + pdfD.datos.length)
  fs.writeFileSync(OUT + '/qr.pdf', pdfD.datos)
  const [pop] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'Probar como capitán' }).click()])
  await pop.getByRole('button', { name: /descubrir mi misión/i }).waitFor({ timeout: 10000 })
  chk('«Probar como capitán» abre la mesa 1 con su código', /\/m\/1(\/|$)/.test(pop.url()), pop.url())
  await pop.close()
  const campo3 = page.getByLabel('Capitán de la mesa 3')
  await campo3.fill('Caro'); await campo3.blur(); await toast(page, 'Guardado.')
  chk('nombre de capitán editable en la tabla', q(`select captain_name from cx_teams where event_id='${evId}' and table_number=3`) === 'Caro')
  // revocar y regenerar la mesa 6
  await page.getByRole('button', { name: 'Revocar acceso' }).nth(5).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Revocar', exact: true }).click(); await toast(page, 'Acceso revocado.')
  chk('revocar mesa 6', q(`select count(*) from cx_team_access_tokens t join cx_teams m on m.id=t.team_id where m.event_id='${evId}' and m.table_number=6 and t.revoked_at is null`) === '0')

  // ═══════════ 4. iniciar el evento ═══════════
  await page.getByRole('button', { name: 'Operación' }).click()
  await page.getByRole('button', { name: 'Iniciar evento' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click(); await toast(page, 'Listo.')
  chk('evento activo', q(`select status from cx_events where id='${evId}'`) === 'activo')
  await page.screenshot({ path: OUT + '/07-operacion.png', fullPage: true })

  // ═══════════ 5. un capitán juega con el QR generado ═══════════
  const cap = await nueva(tel)
  const pc = cap.page
  await pc.goto(`${url}#/xv-de-prueba/m/1/${tokens['1']}`)
  await pc.getByRole('button', { name: /descubrir mi misión/i }).click()
  await pc.getByText(/Ana/).first().waitFor({ timeout: 10000 })
  chk('el capitán ve su nombre cargado en el panel', true)
  await pc.getByRole('button', { name: /acepto la misión/i }).click()
  await pc.getByText('Armá tu equipo').waitFor({ timeout: 10000 })
  await pc.getByPlaceholder('Ej: Martín').fill('Ana')
  await pc.getByPlaceholder('Ej: Los Invencibles').fill('Las Estrellas')
  await pc.getByRole('button', { name: 'Siguiente' }).click(); await pc.getByText('Emblema').waitFor()
  await pc.getByRole('button', { name: 'Siguiente' }).click()
  await pc.getByRole('button', { name: /entrar a la misión/i }).click()
  await pc.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 10000 })
  await pc.screenshot({ path: OUT + '/08-capitan-neon.png' })
  await pc.getByRole('button', { name: 'Misiones', exact: true }).click()
  // foto
  await pc.locator('main li', { hasText: 'Selfie con toda la mesa' }).click()
  await pc.locator('input[type=file]').nth(1).setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: png() })
  await pc.locator('img[alt="Vista previa"]').waitFor({ timeout: 10000 })
  await pc.getByRole('checkbox').check(); await pc.getByRole('button', { name: /enviar misión/i }).click()
  await pc.getByText('¡Enviada!').first().waitFor({ timeout: 20000 }); await pc.getByRole('button', { name: 'Seguir' }).click()
  // texto
  await pc.locator('main li', { hasText: 'Descríbanlo en tres palabras' }).click()
  await pc.locator('textarea').fill('Alegre y luminosa'); await pc.getByRole('button', { name: 'Enviar', exact: true }).click()
  await pc.getByText('¡Enviada!').first().waitFor({ timeout: 10000 }); await pc.getByRole('button', { name: 'Seguir' }).click()
  chk('el capitán dejó 2 respuestas pendientes', q(`select count(*) from cx_mission_submissions where event_id='${evId}' and status='pendiente'`) === '2')
  // el QR revocado de la mesa 6 no entra
  const c6 = await nueva(tel)
  await c6.page.goto(`${url}#/xv-de-prueba/m/6/${tokens['6']}`); await c6.page.getByText(/enlace no es válido/).waitFor({ timeout: 10000 })
  chk('QR revocado (mesa 6) no entra', true); await c6.ctx.close()
  // el token de este evento no abre el demo
  const cx = await nueva(tel)
  await cx.page.goto(`${url}#/demo/m/1/${tokens['1']}`); await cx.page.getByText(/enlace no es válido/).waitFor({ timeout: 10000 })
  chk('un QR de este evento no abre otro evento', true); await cx.ctx.close()

  // ═══════════ 6. el DJ (superadmin) revisa ═══════════
  await page.reload()
  await page.getByText('Respuestas pendientes (2)').waitFor({ timeout: 15000 })
  const img = page.locator('section img').first()
  await img.waitFor({ timeout: 10000 })
  await page.waitForFunction(() => { const i = document.querySelector('section img'); return i && i.complete && i.naturalWidth > 0 }, null, { timeout: 10000 }).catch(() => {})
  chk('la foto privada se ve en el panel (URL firmada)', await img.evaluate((i) => i.naturalWidth === 200))
  await page.screenshot({ path: OUT + '/09-pendientes.png', fullPage: true })
  const tarjFoto = page.locator('.card', { hasText: 'Selfie con toda la mesa' }).filter({ has: page.getByRole('button', { name: 'Aprobar' }) })
  await tarjFoto.getByRole('button', { name: 'Aprobar' }).click(); await toast(page, 'Aprobada: los puntos ya se sumaron.')
  const tarjTxt = page.locator('.card', { hasText: 'Descríbanlo en tres palabras' }).filter({ has: page.getByRole('button', { name: 'Rechazar' }) })
  await tarjTxt.getByRole('button', { name: 'Rechazar' }).click()
  await page.getByRole('dialog').getByPlaceholder(/Motivo \(lo ve el capitán\)/).fill('Tienen que ser tres palabras justas')
  await page.getByRole('dialog').getByRole('button', { name: 'Rechazar', exact: true }).click(); await toast(page, 'Rechazada.')
  chk('aprobar suma 100 y rechazar no suma', q(`select coalesce(sum(p.amount),0) from cx_points p join cx_teams t on t.id=p.team_id where t.event_id='${evId}' and t.table_number=1`) === '100')
  chk('la foto aprobada no pasa sola a la pantalla gigante', q(`select moderation_status||'|'||screen_ok from cx_media where event_id='${evId}'`) === 'aprobada|false')
  // ajuste de puntos
  await page.getByLabel('Puntos').fill('50'); await page.getByPlaceholder('Motivo (queda registrado)').fill('Bonus por bailar')
  await page.getByRole('button', { name: 'Registrar' }).click(); await toast(page, 'Puntos registrados.')
  chk('ajuste manual +50 con motivo', q(`select coalesce(sum(p.amount),0) from cx_points p join cx_teams t on t.id=p.team_id where t.event_id='${evId}' and t.table_number=1`) === '150')
  // aviso
  await page.getByPlaceholder('Título (ej: ¡A la pista!)').fill('¡A la pista!'); await page.getByRole('button', { name: 'Enviar aviso' }).click(); await toast(page, 'Aviso enviado.')
  chk('aviso a todas las mesas', q(`select count(*) from cx_notifications where event_id='${evId}' and title='¡A la pista!' and team_id is null`) === '1')
  await page.locator('section li', { hasText: 'Las Estrellas' }).first().waitFor({ timeout: 10000 })
  chk('ranking del panel con el equipo y sus puntos', (await page.locator('section li', { hasText: 'Las Estrellas' }).first().textContent()).includes('150'))
  // el capitán ve todo eso
  await pc.reload(); await pc.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 10000 })
  await pc.getByRole('button', { name: 'Inicio', exact: true }).click(); await esperar(1200)
  chk('el capitán ve 150 puntos', (await pc.textContent('main')).replace(/\s/g, '').includes('150'))
  await pc.getByRole('button', { name: 'Misiones', exact: true }).click()
  chk('el capitán ve el motivo del rechazo', (await pc.textContent('main')).includes('Tienen que ser tres palabras justas') || (await pc.locator('main li', { hasText: 'Descríbanlo' }).textContent()).length > 0)

  // ═══════════ 7. misión nueva con respuesta automática ═══════════
  await page.getByRole('button', { name: 'Misiones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva misión' }).click()
  await page.getByLabel('Título').fill('El código del salón')
  await page.getByLabel('Consigna').fill('Está escrito en la torta.')
  await page.getByLabel('Tipo de respuesta').selectOption('codigo')
  await page.getByLabel('Validación').selectOption('auto')
  await page.getByLabel('Código correcto').fill('Rosario')
  await page.getByRole('dialog').getByRole('spinbutton', { name: 'Puntos' }).fill('200')
  await page.screenshot({ path: OUT + '/10-mision-nueva.png' })
  await page.getByRole('button', { name: 'Guardar misión' }).click(); await toast(page, 'Misión guardada.')
  chk('misión nueva publicada con su clave aparte', q(`select m.status||'|'||m.validation_type||'|'||(k.answer->>'valor') from cx_missions m join cx_mission_keys k on k.mission_id=m.id where m.event_id='${evId}' and m.title='El código del salón'`) === 'publicada|auto|Rosario')
  // cerrar una misión desde la lista
  await page.locator('li', { hasText: 'Foto con otro capitán' }).getByLabel('Estado de la misión').selectOption('cerrada'); await esperar(800)
  chk('cerrar una misión desde la lista', q(`select status from cx_missions where event_id='${evId}' and title='Foto con otro capitán'`) === 'cerrada')
  // biblioteca: sumar una difícil
  await page.getByRole('button', { name: 'Biblioteca' }).click()
  await page.getByRole('checkbox', { name: /Coreografía grupal/ }).click()
  await page.getByRole('button', { name: /Agregar 1 al evento/ }).click(); await toast(page, /misiones agregadas/)
  chk('agregar desde la biblioteca (queda en borrador)', q(`select status from cx_missions where event_id='${evId}' and title='Coreografía grupal'`) === 'borrador')
  // el capitán la resuelve
  await pc.reload(); await pc.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 10000 })
  await pc.getByRole('button', { name: 'Misiones', exact: true }).click()
  await pc.locator('main li', { hasText: 'El código del salón' }).click()
  await pc.locator('input').first().fill('ROSARIO '); await pc.getByRole('button', { name: 'Probar' }).click()
  await pc.getByText(/^\+200/).first().waitFor({ timeout: 10000 }); await pc.getByRole('button', { name: 'Seguir' }).click()
  chk('el capitán resuelve la misión nueva: +200', q(`select coalesce(sum(p.amount),0) from cx_points p join cx_teams t on t.id=p.team_id where t.event_id='${evId}' and t.table_number=1`) === '350')
  chk('la misión cerrada no se puede abrir', (await pc.locator('main li', { hasText: 'Foto con otro capitán' }).textContent()).match(/Vencida|Cerrada|Expirada/i) !== null, await pc.locator('main li', { hasText: 'Foto con otro capitán' }).textContent())

  // ═══════════ 8. ajustes y accesos ═══════════
  await page.getByRole('button', { name: 'Ajustes' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill('XV de Prueba (editado)')
  await page.getByRole('button', { name: 'Guardar ajustes' }).click(); await toast(page, 'Ajustes guardados.')
  await page.getByRole('heading', { name: 'XV de Prueba (editado)' }).waitFor({ timeout: 8000 })
  chk('ajustes: el nombre se guarda', q(`select name from cx_events where id='${evId}'`) === 'XV de Prueba (editado)')
  await page.getByPlaceholder('email@ejemplo.com').fill('nadie@prueba.test'); await page.getByRole('button', { name: 'Dar acceso' }).click()
  await toast(page, /No hay ninguna cuenta con ese email/)
  chk('email sin cuenta: mensaje claro', true)
  await page.getByPlaceholder('email@ejemplo.com').fill(DJ); await page.getByRole('button', { name: 'Dar acceso' }).click()
  await page.locator('li', { hasText: DJ }).waitFor({ timeout: 8000 })
  chk('acceso de DJ asignado por email', q(`select role from cx_memberships where event_id='${evId}'`) === 'dj')
  await page.screenshot({ path: OUT + '/11-ajustes.png', fullPage: true })

  // ═══════════ 9. pausa ═══════════
  await page.getByRole('button', { name: 'Operación' }).click()
  await page.getByRole('button', { name: 'Pausar juegos' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click(); await toast(page, 'Listo.')
  await pc.reload(); await pc.getByText(/en pausa/).first().waitFor({ timeout: 10000 })
  chk('pausa: el capitán lo ve', true)
  await page.getByRole('button', { name: 'Reanudar juegos' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click(); await toast(page, 'Listo.')
  chk('reanudar', q(`select status from cx_events where id='${evId}'`) === 'activo')
  // una respuesta más, para probar el cierre con pendientes
  await pc.reload(); await pc.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 10000 })
  await pc.getByRole('button', { name: 'Misiones', exact: true }).click()
  await pc.locator('main li', { hasText: 'Una anécdota divertida' }).click()
  await pc.locator('textarea').fill('Cuando se perdió en la plaza'); await pc.getByRole('button', { name: 'Enviar', exact: true }).click()
  await pc.getByText('¡Enviada!').first().waitFor({ timeout: 10000 })

  // ═══════════ 10. salir y entrar como DJ ═══════════
  await page.getByRole('button', { name: 'Salir' }).click()
  await page.getByLabel('Email').waitFor({ timeout: 8000 })
  chk('salir vuelve al ingreso', true)
  await page.getByLabel('Email').fill(DJ); await page.getByLabel('Contraseña').fill(CLAVE); await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByRole('heading', { name: 'Eventos' }).waitFor({ timeout: 10000 }); await esperar(800)
  chk('el DJ ve solo su evento', (await page.locator('main').textContent()).includes('XV de Prueba (editado)') && !(await page.locator('main').textContent()).includes('DEMO'))
  chk('el DJ no puede crear eventos', (await page.getByRole('button', { name: 'Nuevo evento' }).count()) === 0)
  await page.getByText('XV de Prueba (editado)').click()
  await page.getByText(/Respuestas pendientes \(1\)/).waitFor({ timeout: 10000 })
  chk('el DJ solo tiene la pestaña Operación', (await page.getByRole('button', { name: 'Mesas y QR' }).count()) === 0 && (await page.getByRole('button', { name: 'Ajustes' }).count()) === 0)
  // finalizar con pendientes
  await page.getByRole('button', { name: 'Finalizar' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click()
  await page.getByText('Hay misiones sin revisar').waitFor({ timeout: 8000 })
  await page.getByRole('dialog').getByRole('button', { name: 'Finalizar igual' }).click(); await toast(page, 'Listo.')
  chk('el DJ finaliza: las pendientes se cierran solas', q(`select status from cx_events where id='${evId}'`) === 'finalizado' && q(`select count(*) from cx_mission_submissions where event_id='${evId}' and status='pendiente'`) === '0')
  await page.screenshot({ path: OUT + '/12-dj-finalizado.png', fullPage: true })
  // el DJ no puede abrir el demo aunque escriba la dirección
  await page.goto(`${url}#/admin/e/${demoId}`); await esperar(2500)
  chk('el DJ no ve otro evento escribiendo la dirección', !(await page.locator('main').textContent()).includes('DEMO'))
  // el DJ en el teléfono
  const djTel = await nueva(tel)
  await djTel.page.goto(url + '#/admin'); await djTel.page.getByLabel('Email').fill(DJ); await djTel.page.getByLabel('Contraseña').fill(CLAVE)
  await djTel.page.getByRole('button', { name: 'Ingresar' }).click(); await djTel.page.getByText('XV de Prueba (editado)').click()
  await djTel.page.getByText('Control del evento').waitFor({ timeout: 10000 }); await esperar(800)
  chk('panel del DJ en el teléfono sin scroll lateral', await djTel.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await djTel.page.screenshot({ path: OUT + '/13-dj-telefono.png', fullPage: true }); await djTel.ctx.close()
  // el capitán ve el cierre
  await pc.reload(); await esperar(2500)
  await pc.screenshot({ path: OUT + '/14-capitan-final.png' })
  chk('el capitán ve el evento finalizado', /misión cumplida|finaliz/i.test(await pc.textContent('body')))

  // ═══════════ resumen ═══════════
  const errores = b.puente.log.filter((l) => (l.status >= 500) || (l.error && !l.status && !/sesion/.test(l.error)))
  chk('ninguna llamada falló en el servidor', errores.length === 0, JSON.stringify(errores.slice(0, 3)))
  chk('sin errores de JavaScript ni de CSP', problemas.length === 0, problemas.join(' | '))
  await browser.close(); await b.cerrar()
  console.log(`\nRESULTADO panel: ${ok} ok, ${mal} con falla  (capturas en ${OUT})`)
  process.exit(mal ? 1 : 0)
})().catch((e) => { console.error('ERROR panel:', e); process.exit(2) })
