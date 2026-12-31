/* ═══════════════════════════════════════════════════════════════
   LA NOCHE DE LA FIESTA, EN LA PANTALLA DEL SALÓN

   Lo que pasa de verdad: llegan diez fotos juntas, el organizador
   aprueba salteado o baja una, el wifi se corta un rato y un
   invitado deja un saludo de voz. Nada de eso puede vaciar la
   proyección, mostrar un cartel de error ni esperar media hora.
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const { crearFake } = require('./fakesb.js');
const B = 'http://127.0.0.1:8099';
const fallas = [];
const af = (ok, que, det = '') => { if (!ok) fallas.push(que); console.log(`  ${ok ? '✓' : '✗'} ${que}${ok || det === '' ? '' : ' → ' + det}`); };
const titulo = (t) => console.log('\n─── ' + t + ' ───');
const COD = 'QUI-NOCHE';
const hasta = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
const men = (n, ts, estado = 'aprobado') => ({ id: 'm' + n, codigo: COD, kind: 'mensaje', url: '', autor: 'Inv' + n, texto: 'saludo-' + n + '-fin', estado, ts });

async function fiesta(browser, cuantos, ruta, extra) {
  const f = crearFake('ok');
  f.db.ce_eventos.push({ codigo: COD, nombre: 'La noche', fecha: '2020-01-01', tono: '#A8C8EA', moderar: false, cerrado: false, creado: 1, vence: '2099-01-01', camara: false });
  for (let i = 0; i < cuantos; i++) f.db.ce_items.push(men(i, 1000 + i));
  const red = { corta: false };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['microphone'], ...(extra || {}) });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => af(false, 'sin errores JS', e.message));
  await f.instalar(p);
  await p.route('**/kuqlqgrwsospwjexodqa.supabase.co/**', (r) => (red.corta ? r.abort('failed') : r.fallback()));
  await p.addInitScript(() => { window.__vistos = new Set();
    new MutationObserver(() => { for (const c of document.querySelectorAll('#tela .cita,.tela .cita')) { const m = /saludo-(\d+)-fin/.exec(c.textContent); if (m) window.__vistos.add(m[1]); } })
      .observe(document, { childList: true, subtree: true }); });
  await p.goto(B + '/muro.html#' + ruta, { waitUntil: 'domcontentloaded' });
  return { f, p, ctx, red };
}
const alMuro = async (p) => { await p.waitForSelector('[data-modo="muro"]'); await p.click('[data-modo="muro"]'); await p.waitForTimeout(1500); };
const vistos = (p) => p.evaluate(() => [...window.__vistos]);
const cuenta = (p) => p.evaluate(() => (document.querySelector('#cuenta') || { dataset: {} }).dataset.n);
const enTela = (p) => p.evaluate(() => { const c = [...document.querySelectorAll('.cita')].filter((x) => /saludo-/.test(x.textContent)).pop(); return c ? c.textContent : ''; });

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  await Promise.all([
    (async () => {
      const { f, p, ctx } = await fiesta(browser, 40, 'pantalla/' + COD); await alMuro(p);
      for (let i = 100; i < 108; i++) f.db.ce_items.push(men(i, 5000 + i));
      const ok = await hasta(async () => { const v = await vistos(p); return [100, 101, 102, 103, 104, 105, 106, 107].every((n) => v.includes(String(n))); }, 55000);
      titulo('llegan ocho juntas'); af(ok, 'se proyectan las ocho en menos de un minuto', (await vistos(p)).filter((n) => +n >= 100).join());
      await ctx.close();
    })(),
    (async () => {
      const { f, p, ctx, red } = await fiesta(browser, 12, 'pantalla/' + COD); await alMuro(p);
      const antes = await cuenta(p); red.corta = true; await p.waitForTimeout(17000);
      const t = await p.evaluate(() => document.body.innerText.toLowerCase());
      const v1 = (await vistos(p)).length; await p.waitForTimeout(9000); const v2 = (await vistos(p)).length;
      const dur = await cuenta(p);
      red.corta = false; f.db.ce_items.push(men(50, 9000));
      const vuelve = await hasta(async () => (await vistos(p)).includes('50'), 25000);
      titulo('el wifi se corta con la fiesta andando');
      af(antes === '12' && dur === '12', 'el contador no cae a cero', antes + ' → ' + dur);
      af(/reconectando/.test(t), 'avisa chiquito que está reconectando');
      af(!/sin conexi|error|failed/.test(t), 'sin carteles de error en la proyección', t.slice(0, 120));
      af(v2 > v1, 'y sigue pasando lo que ya tenía', v1 + ' → ' + v2);
      af(vuelve, 'vuelve la señal y entra lo nuevo');
      await ctx.close();
    })(),
    (async () => {
      const { f, p, ctx } = await fiesta(browser, 12, 'pantalla/' + COD); await alMuro(p);
      f.db.ce_items.push(men(70, 1003.5));                       // esperaba desde temprano y se aprueba ahora
      const sale = await hasta(async () => (await vistos(p)).includes('70'), 25000);
      await p.waitForTimeout(500);
      const cual = ((await enTela(p)).match(/saludo-(\d+)/) || [])[1];
      f.db.ce_items = f.db.ce_items.filter((i) => i.id !== 'm' + cual);
      const n = String(f.db.ce_items.length);
      const baja = await hasta(async () => (await cuenta(p)) === n && !(await enTela(p)).includes('saludo-' + cual + '-'), 20000);
      titulo('aprobar salteado y bajar una');
      af(sale, 'la que esperaba desde antes sale en la vuelta siguiente');
      af(baja, 'la que se baja se va de la pantalla enseguida', 'saludo-' + cual);
      await ctx.close();
    })(),
    (async () => {
      const { f, p, ctx, red } = await fiesta(browser, 0, 'subir/' + COD, { viewport: { width: 390, height: 844 } });
      /* la base de hoy: sin sql/enero.sql la puerta no conoce "audio" */
      let conAudio = 0;
      await p.route('**/rest/v1/ce_items*', (r) => {
        if (r.request().method() !== 'POST') return r.fallback();
        const b = r.request().postData() || '';
        if (/"kind":"audio"/.test(b)) { conAudio++; return r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: '28000', message: 'Tipo de recuerdo desconocido' }) }); }
        return r.fallback();
      });
      await p.waitForSelector('#enviar', { state: 'attached' });
      titulo('el invitado');
      af(!!(await p.$('#fileCam')) && !!(await p.$('#file')), 'puede sacar la foto ahí o elegirla');
      const voz = p.locator('.chips button,.tabs button').filter({ hasText: /voz|audio/i }).first();
      await voz.click(); await p.waitForTimeout(400);
      await p.fill('#autor', 'Tía Marta');
      const grabar = p.locator('#rec,#grabar,.grabar').first(); await grabar.click(); await p.waitForTimeout(1800); await grabar.click(); await p.waitForTimeout(800);
      await p.click('#enviar');
      const entro = await hasta(() => f.db.ce_items.length === 1, 12000);
      af(entro && conAudio === 1 && f.db.ce_items[0].kind === 'voz', 'el saludo de voz entra aunque falte el SQL nuevo', JSON.stringify(f.db.ce_items[0] || null) + ' ' + conAudio);
      await p.goto('about:blank'); await p.goto(B + '/muro.html#subir/' + COD);
      await p.waitForSelector('#autor');
      af((await p.inputValue('#autor')) === 'Tía Marta', 'no tiene que escribir el nombre de nuevo');
      red.corta = true; await p.goto('about:blank'); await p.goto(B + '/muro.html#subir/' + COD);
      af(await hasta(async () => !!(await p.$('#enviar')), 15000), 'el que ya había entrado no necesita señal para seguir mandando');
      await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('ce:fiesta:')).forEach((k) => localStorage.removeItem(k)));      // ahora, uno que escanea por primera vez
      await p.goto('about:blank'); await p.goto(B + '/muro.html#subir/' + COD);
      const dice = await hasta(async () => !!(await p.$('#sinSenal')), 45000);
      red.corta = false; const entra = await hasta(async () => !!(await p.$('#enviar')), 20000);
      af(dice && entra, 'sin señal al escanear: lo dice y entra solo cuando vuelve', dice + ' ' + entra);
      await ctx.close();
    })(),
  ]);
  await browser.close();
  console.log(fallas.length ? `\nFALLARON ${fallas.length}` : '\n✓ Sin fallas');
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
