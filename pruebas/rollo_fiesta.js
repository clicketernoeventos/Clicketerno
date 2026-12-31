/* ═══════════════════════════════════════════════════════════════
   LA FIESTA ENTERA DEL ROLLO: 240 FOTOS, WIFI MALO Y REVELADO

   Doce teléfonos sacan veinte fotos cada uno mientras la base contesta
   503, 429 y cortes al azar (semilla fija). Uno se queda sin batería a
   la mitad. Al otro día se revela: todos entran a la vez, y el
   organizador se baja el zip. No puede faltar ni una.
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = 'http://127.0.0.1:8890', TEL = 12, CADA = 20, MINIMO = TEL * CADA, COD = 'QUI-FIESTA1';
let TOTAL = 0;                                    // las que los teléfonos dicen haber sacado
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const hasta = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await dormir(250); } return false; };
let sem = 20270102; const azar = () => (sem = (sem * 1664525 + 1013904223) % 4294967296) / 4294967296;
const bd = { ev: { codigo: COD, nombre: 'La fiesta', tono: '#D9AE72', camara: true, cerrado: false, revelado: false, fecha: '2027-01-02', cupo_fotos: 24 },
  rollos: new Map(), disparos: new Map(), album: new Map(), resp: new Set(), fallos: 0, castigo: 0 };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
async function red(ctx) {
  await ctx.route('**/kuqlqgrwsospwjexodqa.supabase.co/**', async (route) => {
    const req = route.request(), u = req.url(); let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
    const J = (x, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }).catch(() => {});
    if (bd.castigo && azar() < bd.castigo) { bd.fallos++; const x = azar(); return x < 0.35 ? J({ message: 'busy' }, 503) : x < 0.6 ? J({ message: 'rate' }, 429) : route.abort('failed').catch(() => {}); }
    if (u.includes('ce_evento_publico')) return J(bd.ev);
    if (u.includes('/rest/v1/ce_eventos')) { if (req.method() === 'PATCH') { Object.assign(bd.ev, b); return route.fulfill({ status: 204, body: '' }); } return J([bd.ev]); }
    if (u.includes('ce_quien_soy')) return J({ llego_la_clave: false, es_maestra: false });
    if (u.includes('ce_mi_rollo')) { if (!bd.rollos.has(b.p_token)) bd.rollos.set(b.p_token, { nombre: b.p_nombre, n: 0 });
      return J({ token: b.p_token, nombre: b.p_nombre, disparos: bd.rollos.get(b.p_token).n, cupo: 24, camara: true, cerrado: bd.ev.cerrado, revelado: bd.ev.revelado, revela_en: null }); }
    if (u.includes('ce_tomar_foto')) { const r = bd.rollos.get(b.p_token);
      if (bd.ev.cerrado) return J({ code: '28000', message: 'La cámara ya cerró' }, 403);
      if (bd.disparos.has(b.p_ruta)) return J({ code: '23505', message: 'duplicate key value' }, 409);
      if (r.n >= 24) return J({ code: '28000', message: 'Ya usaste todas tus fotos' }, 403);
      r.n++; bd.disparos.set(b.p_ruta, { id: b.p_ruta, ruta: b.p_ruta, nombre: r.nombre, token: b.p_token, ts: bd.disparos.size });
      if (bd.castigo && azar() < 0.1) return route.abort('failed').catch(() => {});       // anotada, y la respuesta se perdió
      return J({ restantes: 24 - r.n }); }
    if (u.includes('/object/sign/ce-rollos') && req.method() === 'POST') return J(b.paths.map((x) => (bd.album.has(x) ? { path: x, signedURL: '/object/sign/ce-rollos/' + x + '?t=1' } : { path: x, error: 'no' })));
    if (u.includes('/object/sign/ce-rollos/')) return route.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPG }).catch(() => {});
    if (u.includes('/object/ce-respaldo/')) { const k = u.split('/ce-respaldo/')[1]; if (bd.resp.has(k)) return J({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists', code: 'KeyAlreadyExists' }, 400);   // el de verdad contesta 400 con el 409 adentro
      bd.resp.add(k); if (bd.castigo && azar() < 0.1) return route.abort('failed').catch(() => {}); return J({ Key: 'ok' }); }
    if (u.includes('/object/ce-rollos/')) { const k = u.split('/ce-rollos/')[1];
      if (!bd.disparos.has(k.replace('-min.jpg', '.jpg'))) return J({ message: 'sin reserva' }, 403);
      if (bd.album.has(k)) return J({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists', code: 'KeyAlreadyExists' }, 400); bd.album.set(k, 1); if (bd.castigo && azar() < 0.1) return route.abort('failed').catch(() => {}); return J({ Key: 'ok' }); }
    if (u.includes('ce_album_de')) { const l = [...bd.disparos.values()]; return J({ revelado: bd.ev.revelado, mias: l.filter((x) => x.token === b.p_token), todas: l.slice(-400), total_fotos: l.length, total_invitados: bd.rollos.size }); }
    if (u.includes('ce_album_pagina')) return J([...bd.disparos.values()].slice(b.p_desde, b.p_desde + b.p_cuanto));
    if (u.includes('ce_camara_stats')) return J({ invitados: bd.rollos.size, fotos: bd.disparos.size, revelado: bd.ev.revelado });
    return J({ code: 'PGRST202' }, 404);
  });
}
const enteras = () => [...bd.album.keys()].filter((k) => !k.endsWith('-min.jpg')).length;
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const tel = [];
  for (let i = 0; i < TEL; i++) { const ctx = await br.newContext({ viewport: { width: 390, height: 700 }, permissions: ['camera'] }); await red(ctx);
    /* Cada foto sacada se anota por su NOMBRE al entrar a la cola. El contador
       de la pantalla no sirve para contar: tras recargar puede contar dos
       veces la que estaba viajando. */
    await ctx.addInitScript(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, ...a) {
      if (v && v.ruta && v.token) { const s = new Set(JSON.parse(localStorage.getItem('qa:sacadas') || '[]')); s.add(v.ruta); localStorage.setItem('qa:sacadas', JSON.stringify([...s])); }
      return put.call(this, v, ...a); }; });
    await ctx.addInitScript((n) => { localStorage.setItem('ce:revelado:QUI-FIESTA1', '1');   // el cuarto oscuro lo mide rollo_revelado
      if (!localStorage.getItem('ce:rollo:QUI-FIESTA1')) localStorage.setItem('ce:rollo:QUI-FIESTA1', JSON.stringify({ token: 'telefono-' + n, nombre: 'Tel ' + n })); }, i);
    const p = await ctx.newPage(); p.on('pageerror', (e) => af(false, 'sin errores JS', e.message)); tel.push(p); }
  await Promise.all(tel.map((p) => p.goto(BASE + '/rollo.html?e=' + COD, { waitUntil: 'domcontentloaded' })));
  await Promise.all(tel.map((p) => p.waitForSelector('#disparo', { timeout: 40000 }))); await dormir(2000);
  bd.castigo = 0.35;
  await Promise.all(tel.map(async (p, i) => {
    for (let n = 0; n < CADA; n++) {
      if (i === 3 && n === 10) { await p.waitForTimeout(500); await p.reload({ waitUntil: 'domcontentloaded' }); bd.castigo = 0.2; await p.waitForSelector('#disparo', { timeout: 60000 }); await p.waitForTimeout(1500); bd.castigo = 0.35; }
      const antes = await p.evaluate(() => +document.querySelector('#cRestan').textContent);
      for (let v = 0; v < 25; v++) { await p.evaluate(() => { const b = document.querySelector('#disparo'); if (b && !b.disabled) b.click(); });
        await p.waitForTimeout(350); if ((await p.evaluate(() => +(document.querySelector('#cRestan') || {}).textContent)) < antes) break; }
    } }));
  console.log(`  tras la tormenta: anotadas ${bd.disparos.size}, en el rollo ${enteras()}, en el respaldo ${bd.resp.size}, fallos ${bd.fallos}`);
  bd.castigo = 0; await dormir(4000);   // que termine de guardarse la última: con la máquina cargada se contaba una de menos
  const nombres = (await Promise.all(tel.map((p) => p.evaluate(() => JSON.parse(localStorage.getItem('qa:sacadas') || '[]'))))).flat();
  TOTAL = nombres.length;
  af(TOTAL >= MINIMO, `se sacaron al menos ${MINIMO}`, TOTAL);
  const pend = () => Promise.all(tel.map((p) => p.evaluate(() => new Promise((ok) => { const q = indexedDB.open('ce-cola', 1); q.onsuccess = () => { const g = q.result.transaction('pend').objectStore('pend').getAll(); g.onsuccess = () => ok(g.result.length); }; q.onerror = () => ok(-1); })))).then((l) => l.reduce((a, b) => a + b, 0));
  for (let k = 0; k < 8 && ((await pend()) > 0); k++) { await Promise.all(tel.map((p) => p.evaluate(() => window.dispatchEvent(new Event('online'))))); await dormir(4000); }
  af(bd.fallos > 100, 'el wifi estuvo malo de verdad', bd.fallos);
  af(bd.disparos.size === TOTAL, `la base anotó ${TOTAL}, ni una de más`, bd.disparos.size);
  af(enteras() === TOTAL, `las ${TOTAL} están en el rollo`, enteras());
  const perdidas = nombres.filter((n) => !bd.album.has(n) || !bd.resp.has(n)); af(!perdidas.length, 'una por una: no falta ninguna de las sacadas', perdidas.join());
  af(bd.resp.size === TOTAL, `y las ${TOTAL} en el respaldo`, bd.resp.size);
  af((await pend()) === 0, 'no quedó ninguna en los teléfonos', await pend());
  /* una que volvió la señal con el rollo ya cerrado */
  const p0 = tel[0]; bd.ev.cerrado = true; await p0.evaluate(() => document.querySelector('#disparo') && document.querySelector('#disparo').click()); await p0.waitForTimeout(3500);
  af((await pend()) === 1, 'con el rollo cerrado, la foto queda guardada en el teléfono y no se tira', await pend()); bd.ev.cerrado = false;

  /* ── el domingo: se revela y entran todos juntos, con tropiezos ── */
  const org = await (await br.newContext({ viewport: { width: 1200, height: 800 }, acceptDownloads: true })).newPage(); await red(org.context());
  await org.addInitScript(() => { try { localStorage.setItem('ce:claves', JSON.stringify({ 'QUI-FIESTA1': 'k' })); } catch (e) {} });
  org.on('dialog', (d) => d.accept());
  await org.goto(BASE + '/rollo.html#ev/' + COD); await org.waitForSelector('#revelar', { timeout: 15000 }); await org.click('#revelar'); await org.waitForSelector('#bajarTodas', { timeout: 15000 });
  af(bd.ev.revelado === true, 'el organizador revela');
  bd.castigo = 0.12;
  await Promise.all(tel.map((p) => p.reload({ waitUntil: 'domcontentloaded' })));
  const vio = await Promise.all(tel.map(async (p) => {
    if (!(await hasta(() => p.$('[data-t="todas"]').catch(() => null), 60000))) return -1;
    await p.evaluate(() => { document.querySelectorAll('.cuarto').forEach((c) => c.remove()); document.querySelector('[data-t="todas"]').click(); });
    /* baja como una persona, y si se cortó toca "Seguir trayendo" */
    await hasta(() => p.evaluate((n) => { scrollTo(0, document.body.scrollHeight); const b = document.querySelector('#grillaTodas .mas-fotos button'); if (b) b.click();
      return document.querySelectorAll('#grillaTodas figure').length >= n; }, TOTAL).catch(() => 0), 60000);
    return p.evaluate(() => document.querySelectorAll('#grillaTodas figure').length); }));
  af(vio.every((n) => n === TOTAL), `los doce ven las ${TOTAL} fotos aunque la red tropiece`, vio.join());
  const [dl] = await Promise.all([org.waitForEvent('download', { timeout: 60000 }).catch(() => null), org.click('#bajarTodas')]);
  let n = 0; if (dl) { const z = fs.readFileSync(await dl.path()); for (let i = 0; (i = z.indexOf('PK\x01\x02', i, 'latin1')) >= 0; i += 4) n++; }
  af(n === TOTAL, `el organizador se baja un archivo con las ${TOTAL}`, n);
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
