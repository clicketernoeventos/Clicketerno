/* EL ALTA, CON EL CANDADO DE PRODUCCIÓN PUESTO (sql/activacion.sql).
   El dueño entra con su clave y crea una fiesta: no se le pide código y la
   base no puede rebotarlo. Y si algo rebota, se lee y está en castellano. */
const { chromium } = require('playwright'); const { crearFake } = require('./fakesb.js');
const B = 'http://127.0.0.1:8099'; let fallas = 0;
const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
async function abrir(br, { maestra = '', dueno = true }) {
  const f = crearFake('ok'), base = { libres: new Set(), dados: 0, altas: [] };
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); p.on('pageerror', (e) => af(false, 'sin errores JS', e.message));
  await f.instalar(p); const J = (r, s, b) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
  await p.route('**/rpc/ce_crear_codigo*', (r) => { if (r.request().headers()['x-clave'] !== 'MAESTRA-1') return J(r, 403, { code: '28000', details: null, hint: null, message: 'Sin permiso' });
    const c = 'CE-GEN' + (++base.dados); base.libres.add(c); return J(r, 200, { codigo: c }); });
  await p.route('**/rest/v1/ce_eventos*', (r) => { if (r.request().method() !== 'POST') return r.fallback(); const h = r.request().headers();
    if (h['x-clave'] !== 'MAESTRA-1' && !base.libres.delete(h['x-activacion'])) return J(r, 403, { code: '28000', details: null, hint: null, message: h['x-activacion'] ? 'No encontré ese código de activación' : 'Para crear el evento hace falta un código de activación' });
    base.altas.push({ clave: h['x-clave'] }); return r.fallback(); });
  await p.addInitScript(([m, d]) => { sessionStorage.setItem('ce:pinOK', '1'); if (d) { sessionStorage.setItem('ce:admin', '1'); sessionStorage.setItem('ce:maestra', m); } }, [maestra, dueno]);
  await p.goto(B + '/muro.html#panel'); await p.waitForTimeout(1200);
  if (!(await p.$('#n')) && (await p.$('#pin'))) { await p.fill('#pin', 'clave-local-1'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200); }
  return { p, base, ctx };
}
const crear = async (p, act) => { if (act) await p.fill('#act', act); await p.fill('#n', 'Fiesta de prueba'); await p.evaluate(() => { const a = [...document.querySelectorAll('.tarjeta input[type=checkbox]')][0]; if (a && !a.checked) a.click(); document.querySelector('#crear').click(); }); await p.waitForTimeout(2500); };
const cartel = (p) => p.evaluate(() => { const n = document.querySelector('.recado'); if (!n) return { t: '' }; const c = getComputedStyle(n); return { t: n.textContent, color: c.color, claro: document.body.classList.contains('claro') }; });
(async () => {
  const br = await chromium.launch();
  { const { p, base, ctx } = await abrir(br, { maestra: 'MAESTRA-1' }); af(!(await p.$('#act')), 'al dueño no se le pide código'); await crear(p);
    af(base.altas.length === 1, 'el dueño crea la fiesta', JSON.stringify(await cartel(p))); af(base.altas[0] && base.altas[0].clave !== 'MAESTRA-1', 'y la fiesta queda con SU clave, no con la maestra'); await ctx.close(); }
  { const { p, base, ctx } = await abrir(br, { maestra: 'otra' }); await crear(p); const c = await cartel(p); af(!base.altas.length && /volvé a entrar con tu clave/.test(c.t), 'con la clave vencida le dice qué hacer', c.t); await ctx.close(); }
  { const { p, ctx } = await abrir(br, { dueno: false }); await crear(p, 'CE-NOEXISTE'); const c = await cartel(p);
    af(/No encontré ese código/.test(c.t) && !/[{}"]/.test(c.t), 'un código mal escrito se explica sin texto técnico', c.t);
    af(!c.claro || c.color === 'rgb(255, 255, 255)', 'y el cartel se lee', c.color); await ctx.close(); }
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
