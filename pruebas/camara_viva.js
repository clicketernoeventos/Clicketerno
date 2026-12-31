/* LA CÁMARA CON VIDA (31/12/2026): el que cerró el navegador y vuelve ve
   cuántas le quedan; se cambia de filtro deslizando; y el flash, los adornos y
   las animaciones nunca le hacen perder una foto. Base de mentira. */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8890', COD = 'QUI-VUELVE1', FOTOS = process.env.FOTOS_EN || '';
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const hechas = new Set(); let subidas = 0;
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, permissions: ['camera'] });
  await ctx.route(/supabase\.co/, (r) => { const q = r.request(), u = q.url(), J = (x, c = 200) => r.fulfill({ status: c, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(x) });
    if (q.method() === 'OPTIONS') return J({});
    const b = (() => { try { return q.postDataJSON() || {}; } catch (e) { return {}; } })(), ev = { codigo: COD, nombre: 'Los 15 de Martina', fecha: '2027-01-02', camara: true, cerrado: false, revelado: false, cupo_fotos: 24, tono: '#D9AE72' };
    if (u.includes('ce_evento_publico')) return J(ev);
    if (u.includes('ce_mi_rollo')) return J({ cupo: 24, disparos: hechas.size, revelado: false, cerrado: false, revela_en: null });
    if (u.includes('ce_tomar_foto')) { hechas.add(b.p_ruta); return J({ restantes: 24 - hechas.size, disparos: hechas.size }); }
    if (u.includes('/storage/')) { subidas++; return J({ Key: 'x' }); }
    if (u.includes('/ce_eventos')) return J([ev]);
    return J([]); });
  await ctx.addInitScript((c) => { if (!localStorage.getItem('ce:rollo:' + c)) localStorage.setItem('ce:rollo:' + c, JSON.stringify({ token: 'tel-vuelve-0001', nombre: 'Sofi Pérez' })); }, COD);
  const errs = []; let p;
  const abrir = async () => { p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`${BASE}/rollo.html?e=${COD}`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#disparo'); await p.waitForFunction(() => document.querySelector('#video').videoWidth > 0); };
  const cuenta = () => p.evaluate(() => +document.querySelector('#cRestan').textContent);
  const foto = async (n) => { if (FOTOS) await p.screenshot({ path: `${FOTOS}/${n}.png` }); };
  const sacar = async () => { const a = await cuenta(); await p.click('#disparo'); await p.waitForFunction((n) => +document.querySelector('#cRestan').textContent === n - 1, a, { timeout: 5000 }).catch(() => {}); return (await cuenta()) === a - 1; };
  const desliza = (dx, dy = 0) => p.evaluate(([dx, dy]) => { const n = document.querySelector('.lente'), t = (x, y) => new Touch({ identifier: 1, target: n, clientX: x, clientY: y });
    n.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(200, 400)], changedTouches: [t(200, 400)] })); n.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(200 + dx, 400 + dy)] })); }, [dx, dy]);
  const filtro = () => p.evaluate(() => document.querySelector('.filtro-op[aria-pressed=true]').dataset.f);

  console.log('\nLA PRIMERA VEZ');
  await abrir(); af(!(await p.$('.te-quedan')), 'al que recién entra no le habla de "volviste"');
  await p.waitForTimeout(700); await foto('1-entrada');
  af(await sacar(), 'saca la primera'); await p.waitForTimeout(330); await foto('2-disparo');
  af(await p.evaluate(() => { const c = document.querySelector('.negativo canvas'); return !c || /blur/.test(getComputedStyle(c).filter); }), 'la foto que vuela al rollo va velada: no se ve antes del revelado');
  await p.waitForTimeout(1500); af(!(await p.$('.negativo')), 'y no deja nada tirado en la pantalla'); await foto('3-lista');
  af(await sacar(), 'saca la segunda'); await p.waitForTimeout(1200);
  af(/^Te quedan 22 fotos/.test(await p.title()), 'la pestaña dice cuántas le quedan', await p.title());

  console.log('\nCERRÓ EL NAVEGADOR Y VOLVIÓ');
  await p.close(); await abrir(); await p.waitForTimeout(700);
  const t = await p.evaluate(() => (document.querySelector('.te-quedan') || {}).innerText || ''); await foto('4-vuelve');
  af(/te quedan\s+22\s+fotos/i.test(t) && /Sofi/.test(t), 'lo primero que lee: le quedan 22', t.replace(/\n/g, ' '));
  af(await sacar(), 'y con el cartel puesto se puede sacar igual'); await p.waitForTimeout(700); af(!(await p.$('.te-quedan')), 'que lo cierra');
  await p.click('#salirCam'); await p.waitForSelector('#pausa'); af(/21/.test(await p.innerText('#pausa')), 'en pausa dice 21'); await foto('5-pausa');
  await p.click('#seguir'); await p.waitForSelector('#disparo'); await p.waitForTimeout(600); af(!(await p.$('.te-quedan')), 'si viene de la pausa no se lo repite');
  await p.waitForFunction(() => document.querySelector('#video').videoWidth > 0);
  await p.evaluate(() => { const D = Date.now; Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__h }); window.__h = true; document.dispatchEvent(new Event('visibilitychange')); Date.now = () => D() + 7e5; window.__h = false; document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(300); af(!!(await p.$('.te-quedan')), 'dejó la pestaña y volvió a los diez minutos: se lo recuerda'); await p.waitForTimeout(4900); af(!(await p.$('.te-quedan')), 'y se va solo');

  console.log('\nFILTROS CON EL DEDO');
  const f0 = await filtro(); await desliza(-140); await p.waitForTimeout(250); const f1 = await filtro(); await foto('6-filtro'); af(f1 !== f0, 'deslizar cambia el filtro', f1);
  af(await p.evaluate((f) => localStorage.getItem('ce:filtro') === f, f1), 'y queda recordado'); await desliza(140); af((await filtro()) === f0, 'para el otro lado, vuelve al anterior');
  await desliza(-25); await desliza(-80, 90); af((await filtro()) === f0, 'apoyar el dedo o ir en diagonal no cambia nada');
  await p.click('#filtroChip'); await p.waitForTimeout(700); await foto('7-tira'); await p.click('.filtro-op[data-f=bn]'); af((await filtro()) === 'bn', 'y tocando la tira también');

  console.log('\nEL FLASH NUNCA FRENA');
  af(await p.isHidden('#luz'), 'si el teléfono no deja manejar la linterna, el botón no aparece');
  await p.click('#girar'); await p.waitForTimeout(900); af(await p.isVisible('#luz'), 'en la selfie está: ilumina la pantalla'); await p.click('#luz');
  af(await sacar(), 'selfie con flash: sale'); await p.waitForTimeout(300); af(!(await p.$('.luz-cara.on')), 'y la pantalla no queda en blanco');
  await p.evaluate(() => { MediaStreamTrack.prototype.getCapabilities = () => ({ torch: true }); MediaStreamTrack.prototype.applyConstraints = (c) => { (window.__luz = window.__luz || []).push(c.advanced[0].torch); return new Promise(() => {}); }; });
  await p.click('#girar'); await p.waitForTimeout(900); af(await p.isVisible('#luz') && await sacar(), 'con la linterna colgada, la foto sale igual');
  af(await p.evaluate(() => { const l = window.__luz || []; return l.length === 2 && l[0] && !l[1]; }), 'y la linterna se apaga después'); await foto('8-flash');
  await p.waitForTimeout(2500); af(hechas.size === 5 && subidas >= 10, 'las cinco llegaron, con sus copias', hechas.size + '/' + subidas);
  af(!errs.length, 'sin errores', errs.join());
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message.slice(0, 300)); process.exit(1); });
