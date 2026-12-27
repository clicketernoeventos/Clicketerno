// La muestra (#/muestra) de punta a punta en un teléfono: sin base de datos.
// Uso: node captain-src/pruebas/muestra.cjs [base] [foto.jpg]   (base por defecto http://127.0.0.1:8099)
const { chromium, devices } = require('playwright')
const BASE = process.argv[2] || 'http://127.0.0.1:8099'
const FOTO = process.argv[3]
const OUT = '/tmp/cx-muestra'; require('fs').mkdirSync(OUT, { recursive: true })
let ok = 0, mal = 0
const chk = (n, c, x = '') => { if (c) { ok++; console.log('  ok   ' + n) } else { mal++; console.log('  FALLA ' + n + (x ? ' → ' + String(x).slice(0, 300) : '')) } }
const RESP = ['Las tres, en ese orden', 'Los auriculares', 'Las dos últimas', '😂', 'Sorpresa hasta el final']

;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ ...devices['iPhone 13'] })
  const p = await ctx.newPage()
  const errores = []
  p.on('pageerror', (e) => errores.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error' && !/cloudflareinsights|beacon/i.test(m.text())) errores.push(m.text()) })
  p.on('request', (r) => { if (/supabase/.test(r.url())) errores.push('pidió a la base: ' + r.url()) })
  const foto = (n) => p.screenshot({ path: `${OUT}/${n}.png` })
  const misiones = async () => { await p.getByRole('button', { name: 'Misiones', exact: true }).click(); await p.waitForTimeout(400) }
  let festejos = 0
  const cerrarNivel = async () => {
    for (let i = 0; i < 8; i++) {
      await p.waitForTimeout(300)
      const v = p.getByRole('button', { name: /^(¡Vamos!|¡Genial!)$/ })
      if (!(await v.isVisible())) return
      await p.waitForTimeout(1400); await foto(`12-festejo-${++festejos}`); await v.click(); await p.waitForTimeout(600)
    }
  }
  const abrir = async (t) => { await cerrarNivel(); await misiones(); await p.getByRole('button', { name: new RegExp(t) }).first().click(); await p.waitForTimeout(500) }
  const seguir = async () => { await p.getByRole('dialog').getByRole('button', { name: /^(Seguir|Cerrar)$/ }).last().click(); await p.waitForTimeout(900); await cerrarNivel() }

  await p.goto(BASE + '/captain/#/muestra')
  await p.getByRole('button', { name: 'Descubrir mi misión' }).waitFor()
  await p.waitForTimeout(1500); await foto('01-sobre')
  chk('abre el sobre de «Los XV de Lola»', await p.getByText('Los XV de Lola').isVisible())
  await p.getByRole('button', { name: 'Descubrir mi misión' }).click()
  await p.getByRole('button', { name: 'Acepto la misión' }).waitFor({ timeout: 8000 }); await p.waitForTimeout(1800); await foto('02-bienvenida')
  await p.getByRole('button', { name: 'Acepto la misión' }).click()
  await p.getByPlaceholder('Ej: Martín').fill('Caro'); await p.getByPlaceholder('Ej: Los Invencibles').fill('Las Reinas del Vals')
  await p.getByRole('button', { name: 'Siguiente' }).click(); await p.getByRole('button', { name: 'diamond' }).click(); await p.getByRole('button', { name: '#ec4899' }).click()
  await foto('03-equipo'); await p.getByRole('button', { name: 'Siguiente' }).click()
  await p.getByPlaceholder(/nadie nos frena/).fill('¡Mesa 7, la que más baila!')
  await p.getByRole('button', { name: '¡Entrar a la misión!' }).click()
  await p.getByText('Próximos desafíos').waitFor({ timeout: 8000 }); await p.waitForTimeout(1500); await foto('04-tablero')
  chk('entra al tablero con su equipo', await p.getByText('Las Reinas del Vals').first().isVisible())

  // trivia
  await abrir('Trivia')
  await p.getByRole('button', { name: '¡Empezar la trivia!' }).click()
  for (let i = 0; i < 5; i++) {
    await p.getByText(`Pregunta ${i + 1} de 5`).waitFor()
    if (i === 1) await foto('05-trivia')
    await p.getByRole('button', { name: new RegExp(RESP[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click()
    if (i === 1) { await p.waitForTimeout(300); await foto('06-trivia-acierto') }
  }
  await p.getByText('+250').first().waitFor({ timeout: 8000 }); await p.waitForTimeout(800); await foto('07-trivia-puntos')
  chk('trivia perfecta suma 250', true)
  await seguir()

  // ruleta
  await abrir('ruleta')
  const desliza = await p.getByRole('dialog').locator('div.overflow-y-auto').evaluate((d) => { const a = d.scrollHeight > d.clientHeight; d.scrollTop = 400; return a && d.scrollTop > 0 })
  await p.getByRole('dialog').locator('div.overflow-y-auto').evaluate((d) => { d.scrollTop = 0 })
  chk('la hoja de la ruleta se desliza hasta el botón', desliza)
  await foto('08a-ruleta-hoja')
  await p.getByRole('button', { name: 'Girar la ruleta' }).click(); await p.waitForTimeout(1500); await foto('08-ruleta-gira')
  await p.getByRole('button', { name: '¡Lo cumplimos!' }).waitFor({ timeout: 8000 }); await p.waitForTimeout(500); await foto('09-ruleta-reto')
  await p.getByRole('button', { name: '¡Lo cumplimos!' }).click(); await p.getByText('¡Enviada!').waitFor(); await seguir()

  // memotest (lo resuelve recordando lo que vio)
  await abrir('Memotest')
  const cartas = p.locator('button[aria-label]').filter({ has: p.locator('span.rounded-xl') })
  const n = await cartas.count(); chk('memotest con 12 cartas', n === 12, n)
  const visto = {}, hechas = new Set()
  const etiqueta = async (k) => { await cartas.nth(k).click(); await p.waitForTimeout(450); return cartas.nth(k).getAttribute('aria-label') }
  for (let k = 0; k < 12 && hechas.size < 6; k++) {
    if ([...hechas].some((f) => visto[f]?.includes(k))) continue
    const f1 = await etiqueta(k)
    const par = (visto[f1] ?? []).find((j) => j !== k)
    if (par !== undefined) { await cartas.nth(par).click(); hechas.add(f1); await p.waitForTimeout(700); continue }
    ;(visto[f1] ??= []).push(k)
    let k2 = k + 1; while (k2 < 12 && Object.values(visto).flat().includes(k2)) k2++
    if (k2 >= 12) break
    const f2 = await etiqueta(k2); (visto[f2] ??= []).push(k2)
    if (f1 === f2) hechas.add(f1)
    await p.waitForTimeout(900)
    if (f1 !== f2 && visto[f2].length === 2) { await cartas.nth(visto[f2][0]).click(); await cartas.nth(visto[f2][1]).click(); hechas.add(f2); await p.waitForTimeout(700) }
    k = k2
  }
  for (const [f, ks] of Object.entries(visto)) if (ks.length === 2 && !hechas.has(f)) { await cartas.nth(ks[0]).click(); await cartas.nth(ks[1]).click(); hechas.add(f); await p.waitForTimeout(700) }
  // las que faltan: por fuerza bruta
  for (let a = 0; a < 12 && hechas.size < 6; a++) for (let c = a + 1; c < 12 && hechas.size < 6; c++) {
    if (await p.getByText(/Completo en/).isVisible()) break
    const la = await cartas.nth(a).getAttribute('aria-label'); if (la !== 'Carta tapada') break
    await cartas.nth(a).click(); await cartas.nth(c).click(); await p.waitForTimeout(950)
  }
  await p.waitForTimeout(300); await foto('10-memotest')
  await p.getByText(/^\+\d+pts$/).waitFor({ timeout: 10000 }).catch(() => {})
  chk('memotest termina y suma', await p.getByText(/^\+\d+pts$/).isVisible())
  await seguir()

  // palabra secreta, un error y después la correcta
  await abrir('palabra secreta')
  await p.locator('input.input').fill('brindis'); await p.getByRole('button', { name: 'Probar' }).click()
  chk('palabra equivocada avisa', await p.getByText('Respuesta incorrecta').waitFor({ timeout: 5000 }).then(() => true, () => false))
  await p.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).last().click(); await p.waitForTimeout(500)
  await abrir('palabra secreta'); await p.locator('input.input').fill('VALS'); await p.getByRole('button', { name: 'Probar' }).click()
  await p.getByText('+100').first().waitFor(); await seguir()

  // deseo
  await abrir('Un deseo'); await p.locator('textarea').fill('Lola, que esta noche sea la primera de muchas. ¡Te queremos!')
  await p.getByRole('button', { name: 'Enviar' }).click(); await p.getByText('+80').first().waitFor(); await seguir()

  // cofre sorpresa (cada dos misiones)
  await cerrarNivel()
  await p.getByRole('button', { name: 'Inicio', exact: true }).click(); await p.waitForTimeout(800)
  const cofre = p.getByRole('button', { name: /Cofre sorpresa/ }).first()
  chk('aparece un cofre sorpresa', await cofre.isVisible())
  await foto('10b-cofre-tarjeta'); await cofre.click(); await p.waitForTimeout(700)
  for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Abrir el cofre' }).click(); await p.waitForTimeout(500) }
  await p.getByText('puntos extra').waitFor({ timeout: 8000 }); await p.waitForTimeout(700); await foto('10c-cofre-premio')
  chk('el cofre da puntos', true)
  await p.getByRole('button', { name: '¡A seguir sumando!' }).click(); await p.waitForTimeout(1500); await foto('10d-monedas')
  await cerrarNivel()

  // selfie con foto
  if (FOTO) {
    await abrir('Selfie')
    await p.locator('input[type=file]:not([capture])').first().setInputFiles(FOTO)
    await p.locator('input[type=checkbox]').check(); await p.getByRole('button', { name: 'Enviar misión' }).click()
    await p.getByText('¡Enviada!').waitFor({ timeout: 8000 }); await seguir()
    await p.getByText(/aprobó «Selfie/).first().waitFor({ timeout: 20000 }).catch(() => {})
    await foto('11-aprobada')
    chk('el animador aprueba la selfie solo', await p.getByText(/aprobó «Selfie/).first().isVisible())
  }

  // el festejo de nivel (si apareció en algún momento, se cierra)
  const vamos = p.getByRole('button', { name: '¡Vamos!' })
  if (await vamos.isVisible()) { await foto('12-nivel'); await vamos.click() }

  // misión relámpago a los 45 s de armar el equipo
  await p.getByRole('button', { name: 'Avisos' }).click()
  chk('llega la misión relámpago', await p.getByText('⚡ ¡Misión relámpago!').first().waitFor({ timeout: 60000 }).then(() => true, () => false))
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  if (await p.getByRole('heading', { name: 'Avisos' }).isVisible()) await p.mouse.click(200, 60)
  await p.waitForTimeout(400)
  if (await vamos.isVisible()) { await foto('12-nivel'); await vamos.click() }
  await abrir('relámpago'); await p.waitForTimeout(1200); await foto('13-relampago')
  chk('la relámpago tiene reloj', await p.getByText(/^[23]:\d\d$/).isVisible())
  await p.getByRole('button', { name: 'Avisar al animador' }).click(); await seguir()
  await p.waitForTimeout(9000)
  if (await vamos.isVisible()) { await foto('12-nivel'); await vamos.click() }

  await p.getByRole('button', { name: 'Ranking', exact: true }).click(); await p.waitForTimeout(1200); await foto('14-ranking')
  chk('hubo festejos de logros o nivel', festejos >= 2, festejos)
  chk('el ranking muestra 9 mesas', (await p.locator('li', { hasText: 'Mesa ' }).count()) === 9)
  await p.getByRole('button', { name: 'Inicio', exact: true }).click(); await p.waitForTimeout(1500); await foto('15-inicio-final')
  chk('el cartel de la muestra lleva a WhatsApp', (await p.getByRole('link', { name: /WhatsApp/ }).first().getAttribute('href')).startsWith('https://wa.me/5493412506451'))
  await p.getByRole('button', { name: 'Equipo', exact: true }).click(); await p.getByRole('button', { name: 'Ver cómo termina la noche' }).click()
  await p.getByText('Misión cumplida.').waitFor({ timeout: 8000 }); await p.waitForTimeout(1500); await foto('16-cierre')
  chk('el cierre de la noche', true)
  await p.getByRole('button', { name: 'Volver a la fiesta' }).click(); await p.getByText('Próximos desafíos').waitFor({ timeout: 8000 }).catch(() => {})
  chk('vuelve a la fiesta', await p.getByRole('button', { name: 'Misiones', exact: true }).isVisible())
  // abrir de nuevo el link empieza de cero
  await p.goto('about:blank'); await p.goto(BASE + '/captain/#/muestra'); await p.getByRole('button', { name: 'Descubrir mi misión' }).waitFor({ timeout: 8000 })
  chk('el link vuelve a empezar desde el sobre', true)
  chk('sin errores ni pedidos a la base', errores.length === 0, errores.join(' | '))
  await b.close()
  console.log(`RESULTADO muestra: ${ok} ok, ${mal} con falla  (capturas en ${OUT})`)
  process.exit(mal ? 1 : 0)
})().catch((e) => { console.error('ERROR', e.message); process.exit(2) })
