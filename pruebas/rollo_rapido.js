/* ═══════════════════════════════════════════════════════════════
   SACAR UNA ATRÁS DE OTRA, CON EL WIFI DEL SALÓN

   El disparador quedaba bloqueado hasta que la foto terminaba de
   subir, y sin señal no se podía sacar. Acá se mide que sacar no
   espere a nadie, que sin señal no se pierda ni una, que la base
   anote cada foto UNA vez, y que una negativa devuelva el lugar.
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8890';
const SUPA = '**/kuqlqgrwsospwjexodqa.supabase.co/**';
const CUPO = 24;
const fallas = [];
const af = (ok, que, det = '') => { if (!ok) fallas.push(que); console.log(`  ${ok ? '✓' : '✗'} ${que}${ok || det === '' ? '' : ' → ' + det}`); };
const titulo = (t) => console.log('\n─── ' + t + ' ───');

async function montar(browser, cfg) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] });
  const base = { rutas: new Set(), arriba: new Set(), minis: 0, orden: [] };
  await ctx.route(SUPA, async (route) => {
    const u = route.request().url();
    const b = (() => { try { return JSON.parse(route.request().postData() || '{}'); } catch (e) { return {}; } })();
    const json = (x, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }).catch(() => {});
    if (cfg.corte && !cfg.corte(u)) return route.abort('failed');
    if (cfg.lento) await new Promise((r) => setTimeout(r, cfg.lento));
    if (u.includes('ce_evento_publico')) return json({ codigo: 'TEST-1', nombre: 'Fiesta', tono: '#D9AE72', camara: true, cerrado: false });
    if (u.includes('/rest/v1/ce_eventos')) return json([{ codigo: 'TEST-1', nombre: 'Fiesta', tono: '#D9AE72', camara: true, cerrado: false }]);
    if (u.includes('ce_quien_soy')) return json({ llego_la_clave: false, es_maestra: false });
    if (u.includes('ce_mi_rollo')) return json({ token: 'tokentoken', nombre: 'Ana', disparos: base.rutas.size, cupo: CUPO, camara: true, cerrado: false, revelado: false, revela_en: null });
    if (u.includes('ce_tomar_foto')) {
      if (cfg.niega) return json({ message: cfg.niega, code: '28000' }, 403);
      if (base.rutas.has(b.p_ruta)) return json({ code: '23505', message: 'duplicate key value violates unique constraint "ce_disparos_ruta_key"' }, 409);
      base.rutas.add(b.p_ruta); base.orden.push('reserva');
      /* la base la anotó y la respuesta se perdió en el aire */
      if (cfg.pierdeRespuesta) { cfg.pierdeRespuesta = false; return route.abort('failed'); }
      return json({ restantes: CUPO - base.rutas.size });
    }
    if (u.includes('/ce-respaldo/')) { base.orden.push('respaldo'); return json({ Key: 'ok' }); }
    if (u.includes('/object/ce-rollos/')) {
      const ruta = u.split('/ce-rollos/')[1];
      if (ruta.endsWith('-min.jpg')) { base.minis++; return cfg.sinMinis ? json({ message: 'new row violates row-level security policy' }, 403) : json({ Key: 'ok' }); }
      if (!base.rutas.has(ruta)) return json({ message: 'sin reserva' }, 403);
      base.arriba.add(ruta); base.orden.push('rollo'); return json({ Key: 'ok' });
    }
    if (u.includes('ce_devolver_foto')) { base.rutas.delete(b.p_ruta); return json({}); }
    if (u.includes('ce_album_de')) return json({ revelado: false, mias: [], todas: [], total_fotos: 0, total_invitados: 0 });
    return route.fulfill({ status: 404, body: '' }).catch(() => {});
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => af(false, 'sin errores JS', e.message));
  await p.addInitScript(() => localStorage.setItem('ce:rollo:TEST-1', JSON.stringify({ token: 'tokentoken', nombre: 'Ana' })));
  await p.goto(BASE + '/rollo.html?e=TEST-1', { waitUntil: 'domcontentloaded' });
  return { ctx, p, base };
}
const quedan = (p) => p.evaluate(() => Number((document.querySelector('#cRestan') || {}).textContent));
const texto = (p) => p.evaluate(() => document.body.innerText.toLowerCase());
const hasta = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 150)); } return false; };
const sacar = async (p, n) => { for (let i = 0; i < n; i++) { await p.waitForSelector('#disparo:not([disabled])'); await p.click('#disparo'); await p.waitForTimeout(120); } };

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  await Promise.all([
    (async () => {
      const cfg = {}; const { ctx, p, base } = await montar(browser, cfg);
      await p.waitForSelector('#disparo'); await p.waitForTimeout(1500);
      cfg.lento = 1200;                                     // wifi de salón
      const t = Date.now(); await sacar(p, 4); const tardo = Date.now() - t;
      /* armar la foto es trabajo del teléfono: se espera eso y NO la subida, que tarda más de un segundo por paso */
      await p.waitForSelector('#disparo:not([disabled])'); const q = await quedan(p), arribaYa = base.arriba.size;
      const llegan = await hasta(() => base.arriba.size === 4, 40000);
      titulo('cuatro seguidas con la red lenta');
      af(tardo < 6000, 'sacar cuatro no espera a que suban', tardo + ' ms');
      af(q === CUPO - 4 && arribaYa < 4, 'el contador baja en el momento, sin esperar la subida', `${q}, arriba ${arribaYa}`);
      af(llegan, 'y las cuatro terminan arriba', base.arriba.size);
      af(base.rutas.size === 4, 'la base anotó exactamente cuatro', base.rutas.size);
      af(base.orden.slice(0, 3).join() === 'reserva,respaldo,rollo', 'en orden: lugar, respaldo, rollo', base.orden.slice(0, 3).join());
      await hasta(() => base.minis === 4, 6000);
      af(base.minis === 4, 'cada una con su miniatura', base.minis);
      await ctx.close();
    })(),
    (async () => {
      let hay = true; const cfg = { corte: () => hay, sinMinis: true }; const { ctx, p, base } = await montar(browser, cfg);
      await p.waitForSelector('#disparo'); await p.waitForTimeout(1500);
      hay = false; await sacar(p, 3); await p.waitForTimeout(9000);
      const q = await quedan(p), dice = await texto(p);
      const arriba0 = base.arriba.size;
      hay = true; cfg.pierdeRespuesta = true;
      await p.evaluate(() => window.dispatchEvent(new Event('online')));
      const llegan = await hasta(() => base.arriba.size === 3, 30000);
      titulo('sin señal');
      af(q === CUPO - 3, 'se puede seguir sacando', q);
      af(/guardada|guardadas/.test(dice), 'y le dice que quedaron guardadas');
      af(arriba0 === 0 && llegan, 'vuelve la señal y suben las tres solas', base.arriba.size);
      af(base.rutas.size === 3, 'una respuesta perdida no gasta otra del cupo', base.rutas.size);
      af(base.minis === 1, 'si la base no acepta miniaturas, prueba una vez y sigue', base.minis);
      await ctx.close();
    })(),
    (async () => {
      const cfg = {}; const { ctx, p, base } = await montar(browser, cfg);
      await p.waitForSelector('#disparo'); await p.waitForTimeout(1500);
      cfg.niega = 'La base dijo que no'; await sacar(p, 1);
      const vuelve = await hasta(async () => (await quedan(p)) === CUPO && /devolvimos/.test(await texto(p)), 8000);
      titulo('una negativa');
      af(vuelve, 'devuelve el lugar y lo avisa', await quedan(p));
      await ctx.close();
    })(),
    (async () => {
      let hay = false; const { ctx, p } = await montar(browser, { corte: () => hay });
      const avisa = await hasta(async () => /señal/.test(await texto(p)), 40000);
      hay = true; const entra = await hasta(() => p.$('#disparo'), 20000);
      titulo('escanear el QR sin señal');
      af(avisa, 'lo dice'); af(!!entra, 'y entra sola a la cámara cuando vuelve');
      await ctx.close();
    })(),
  ]);
  await browser.close();
  console.log(fallas.length ? `\nFALLARON ${fallas.length}` : '\n✓ Sin fallas');
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
