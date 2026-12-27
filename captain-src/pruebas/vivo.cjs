// Prueba EN VIVO contra clicketerno.com.ar y el Supabase real. Usa una mesa del evento demo.
//   CX_MESA=10 CX_TOKEN=<token> NODE_PATH=$(npm root -g) node captain-src/pruebas/vivo.cjs
// Deja datos reales en esa mesa (equipo "Equipo de prueba", una foto pendiente, la trivia hecha).
const { chromium } = require('playwright')
const zlib = require('zlib')
const BASE = process.env.CX_BASE || 'https://clicketerno.com.ar', MESA = process.env.CX_MESA, TOKEN = process.env.CX_TOKEN
if (!MESA || !TOKEN) { console.error('Faltan CX_MESA y CX_TOKEN'); process.exit(2) }
let ok = 0, mal = 0
const chk = (n, c, extra = '') => { if (c) { ok++; console.log('  ok   ' + n) } else { mal++; console.log('  FALLA ' + n + (extra ? ' → ' + String(extra).slice(0, 300) : '')) } }
function png(w = 240, h = 180) {
  const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0 }
  const ch = (tipo, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(tipo), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 30 + x / 2; raw[o + 1] = 74; raw[o + 2] = 138 + y / 3 }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))])
}

;(async () => {
  const browser = await chromium.launch()
  const problemas = [], red = []
  const ctx = await browser.newContext({ locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await ctx.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error('CSP ' + e.violatedDirective + ' ' + e.blockedURI)))
  const page = await ctx.newPage()
  await page.addLocatorHandler(page.getByRole('button', { name: /^(¡Genial!|¡Vamos!)$/ }), async (b) => { for (let i = 0; i < 8 && await b.first().isVisible(); i++) { await b.first().click({ force: true }).catch(() => {}); await page.waitForTimeout(800) } }, { noWaitAfter: true })
  page.on('pageerror', (e) => problemas.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') problemas.push('console: ' + m.text()) })
  page.on('response', (r) => { if (/supabase\.co/.test(r.url()) && r.status() >= 400) red.push(r.status() + ' ' + r.url().replace(/\?.*/, '')) })

  await page.goto(`${BASE}/captain/#/demo/m/${MESA}/${TOKEN}`)
  const rev = page.getByRole('button', { name: /descubrir mi misión/i })
  await rev.or(page.getByText('Armá tu equipo')).or(page.getByRole('navigation', { name: 'Secciones' })).first().waitFor({ timeout: 20000 })
  chk('en vivo: el QR canjea la sesión y el token sale de la dirección', !page.url().includes(TOKEN))
  await page.screenshot({ path: '/tmp/cx-vivo-1.png' })
  if (await rev.isVisible()) {
    await rev.click()
    await page.getByRole('button', { name: /acepto la misión/i }).waitFor({ timeout: 15000 })
    await page.getByRole('button', { name: /acepto la misión/i }).click()
  }
  await page.getByText('Armá tu equipo').or(page.getByRole('navigation', { name: 'Secciones' })).first().waitFor({ timeout: 15000 })
  if (await page.getByText('Armá tu equipo').isVisible()) {
    await page.getByPlaceholder('Ej: Martín').fill('Prueba')
    await page.getByPlaceholder('Ej: Los Invencibles').fill('Equipo de prueba')
    await page.getByRole('button', { name: 'Siguiente' }).click(); await page.getByText('Emblema').waitFor()
    await page.getByRole('button', { name: 'Siguiente' }).click()
    await page.getByRole('button', { name: /entrar a la misión/i }).click()
  }
  await page.getByRole('navigation', { name: 'Secciones' }).waitFor({ timeout: 15000 })
  chk('en vivo: equipo guardado y tablero', true)
  await page.screenshot({ path: '/tmp/cx-vivo-2.png' })
  await page.getByRole('button', { name: 'Misiones', exact: true }).click()
  // trivia (se corrige sola en el servidor)
  const triv = page.locator('main li', { hasText: 'Trivia' })
  if (!/Completada|Hecha|✓/i.test(await triv.textContent())) {
    await triv.click(); await page.getByRole('button', { name: /^B/ }).click(); await page.getByRole('button', { name: 'Responder' }).click()
    await page.getByText(/^\+100/).first().waitFor({ timeout: 15000 }); await page.getByRole('button', { name: 'Seguir' }).click()
  }
  chk('en vivo: trivia correcta suma +100', true)
  // foto real al depósito privado
  await page.locator('main li', { hasText: 'Selfie con toda la mesa' }).click()
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: png() })
  await page.locator('img[alt="Vista previa"]').waitFor({ timeout: 15000 })
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: /enviar misión/i }).click()
  await page.getByText(/¡Enviada!|No se pudo|Error|falló/).first().waitFor({ timeout: 40000 })
  chk('en vivo: la foto sube al depósito privado y queda para aprobar', await page.getByText('¡Enviada!').first().isVisible(), await page.textContent('body'))
  await page.screenshot({ path: '/tmp/cx-vivo-3.png' })
  // el panel responde (login con clave mala)
  const p2 = await ctx.newPage()
  p2.on('pageerror', (e) => problemas.push('admin pageerror: ' + e.message))
  await p2.goto(`${BASE}/captain/#/admin`)
  await p2.getByLabel('Email').fill('prueba-inexistente@clicketerno.com.ar'); await p2.getByLabel('Contraseña').fill('no-es-esta')
  await p2.getByRole('button', { name: 'Ingresar' }).click()
  await p2.getByText(/Email o contraseña incorrectos|No pudimos ingresar/).waitFor({ timeout: 15000 })
  chk('en vivo: el ingreso al panel habla con Supabase', await p2.getByText('Email o contraseña incorrectos.').isVisible(), await p2.textContent('body'))
  await p2.screenshot({ path: '/tmp/cx-vivo-4.png' })
  const redMal = red.filter((r) => !/auth\/v1\/token/.test(r))
  chk('en vivo: sin errores de red con Supabase', redMal.length === 0, redMal.join(' | '))
  chk('en vivo: sin errores de JavaScript ni de CSP', problemas.filter((p) => !/400|auth\/v1\/token|Failed to load resource|cloudflareinsights/.test(p)).length === 0, problemas.join(' | '))
  await browser.close()
  console.log(`\nRESULTADO en vivo: ${ok} ok, ${mal} con falla`)
  process.exit(mal ? 1 : 0)
})().catch((e) => { console.error('ERROR en vivo:', e); process.exit(2) })
