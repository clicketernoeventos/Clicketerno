/* ═══════════════════════════════════════════════════════════════
   EL MONO: SEIS TELÉFONOS HACIENDO CUALQUIER COSA

   Cada uno saca, recarga, cierra la pestaña y vuelve, toca atrás,
   cambia de filtro y de cámara, pierde la señal, y la red contesta mal
   de todas las formas que existen (503, 429, 401 pasajero, corte, "se
   guardó pero se perdió la respuesta", o nunca contesta). Al final
   vuelve la señal y no puede faltar ni sobrar una foto.
   Otra tirada:  SEMILLA=7 node pruebas/mono.js
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8890', COD = 'QUI-MONO11', TEL = 6, DURA = +(process.env.DURA || 32000), CUPO = 24;
let sem = +(process.env.SEMILLA || 2027); const azar = () => (sem = (sem * 1664525 + 1013904223) % 4294967296) / 4294967296;
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const bd = { ev: { codigo: COD, nombre: 'Mono', tono: '#A8C8EA', camara: true, cerrado: false, revelado: false, fecha: '2027-01-02', cupo_fotos: CUPO }, rollos: new Map(), disparos: new Map(), album: new Map(), resp: new Map(), castigo: 0, golpes: {} };
async function red(ctx) {
  await ctx.route('**/kuqlqgrwsospwjexodqa.supabase.co/**', async (route) => {
    const req = route.request(), u = req.url(); let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
    const J = (x, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }).catch(() => {});
    const golpe = (n, f) => { bd.golpes[n] = (bd.golpes[n] || 0) + 1; return f(); };
    if (bd.sin) return route.abort('failed').catch(() => {});
    if (bd.castigo && azar() < bd.castigo) { const x = azar();
      if (x < 0.25) return golpe('503', () => J({ message: 'busy' }, 503)); if (x < 0.45) return golpe('429', () => J({ message: 'rate' }, 429));
      if (x < 0.55) return golpe('html', () => route.fulfill({ status: 200, contentType: 'text/html', body: '<html>Aceptá las condiciones del wifi</html>' }).catch(() => {}));   // el wifi del salón que pide registrarse
      if (x < 0.62) return golpe('cuelga', () => dormir(25000).then(() => route.abort().catch(() => {}))); return golpe('corte', () => route.abort('failed').catch(() => {})); }
    const perdida = () => bd.castigo && azar() < 0.12;     // se guardó, y la respuesta se perdió
    if (u.includes('ce_evento_publico')) return J(bd.ev); if (u.includes('/rest/v1/ce_eventos')) return J([bd.ev]);
    if (u.includes('ce_mi_rollo')) { if (!bd.rollos.has(b.p_token)) bd.rollos.set(b.p_token, { nombre: b.p_nombre, n: 0 }); const r = bd.rollos.get(b.p_token);
      return J({ token: b.p_token, nombre: r.nombre, disparos: r.n, cupo: CUPO, camara: true, cerrado: false, revelado: false, revela_en: null }); }
    if (u.includes('ce_devolver_foto')) return J(null);
    if (u.includes('ce_tomar_foto')) { const r = bd.rollos.get(b.p_token); if (bd.ev.cerrado) return J({ code: '28000', message: 'La cámara ya cerró' }, 403); if (!r) return J({ code: '28000', message: 'No encontré tu cámara' }, 403);
      if (bd.disparos.has(b.p_ruta)) return J({ code: '23505', message: 'duplicate key value' }, 409); if (r.n >= CUPO) return J({ code: '28000', message: 'Ya usaste todas tus fotos' }, 403);
      r.n++; bd.disparos.set(b.p_ruta, b.p_token); return perdida() ? golpe('respuesta perdida', () => route.abort('failed').catch(() => {})) : J({ restantes: CUPO - r.n }); }
    const sube = /\/object\/(ce-rollos|ce-respaldo)\/(.+)$/.exec(u);
    if (sube && req.method() === 'POST' && !/\/sign\//.test(u)) { const caja = sube[1] === 'ce-rollos' ? bd.album : bd.resp, k = sube[2];
      if (sube[1] === 'ce-rollos' && !bd.disparos.has(k.replace('-min.jpg', '.jpg'))) return J({ message: 'sin reserva' }, 403);
      if (caja.has(k)) return J({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists', code: 'KeyAlreadyExists' }, 400);
      caja.set(k, (req.postDataBuffer() || '').length); return perdida() ? golpe('respuesta perdida', () => route.abort('failed').catch(() => {})) : J({ Key: 'ok' }); }
    if (u.includes('ce_camara_stats')) return J({ invitados: bd.rollos.size, fotos: bd.disparos.size, revelado: false });
    return J({ code: 'PGRST202' }, 404);
  });
}
/* Se anota al pedir guardarla y otra vez cuando el teléfono la GUARDÓ: al que
   cierra la pestaña en el mismo instante del disparo no le quedó foto, ni la
   pantalla se la contó. */
const espia = () => { if (location.protocol === 'about:') return; const put = IDBObjectStore.prototype.put, anotar = (k, v) => { const s = new Set(JSON.parse(localStorage.getItem(k) || '[]')); s.add(v); localStorage.setItem(k, JSON.stringify([...s])); };
  IDBObjectStore.prototype.put = function (v, ...a) { if (v && v.ruta && v.token) { anotar('qa:pedidas', v.ruta); this.transaction.addEventListener('complete', () => anotar('qa:sacadas', v.ruta)); } return put.call(this, v, ...a); }; };
const URLR = BASE + '/rollo.html?e=' + COD;
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), hechos = {}, errores = [];
  const uno = async (i) => { const ctx = await br.newContext({ viewport: { width: 390, height: 740 }, hasTouch: true, permissions: ['camera'] }); await red(ctx); await ctx.addInitScript(espia);
    await ctx.addInitScript((n) => { if (location.protocol !== 'about:' && !localStorage.getItem('ce:rollo:QUI-MONO11')) localStorage.setItem('ce:rollo:QUI-MONO11', JSON.stringify({ token: 'mono-telefono-' + n, nombre: 'Mono ' + n })); }, i);
    const t = { ctx, i }; t.abrir = async () => { t.p = await ctx.newPage(); t.p.on('pageerror', (e) => errores.push(e.message)); t.p.on('dialog', (d) => d.accept().catch(() => {})); await t.p.goto(URLR, { waitUntil: 'domcontentloaded' }).catch(() => {}); }; await t.abrir(); return t; };
  const tel = await Promise.all([...Array(TEL)].map((_, i) => uno(i)));
  await Promise.all(tel.map((t) => t.p.waitForSelector('#disparo', { timeout: 30000 })));
  bd.castigo = 0.3; const fin = Date.now() + DURA;
  const tocar = (t, s) => t.p.evaluate((q) => { const l = [...document.querySelectorAll(q)].filter((b) => !b.disabled && b.offsetParent); if (l.length) l[Date.now() % l.length].click(); }, s).catch(() => {});
  const cosas = [['saca', 50, (t) => tocar(t, '#disparo')], ['saca dos seguidas', 8, async (t) => { await tocar(t, '#disparo'); await tocar(t, '#disparo'); }], ['filtro', 6, (t) => tocar(t, '[data-f]')], ['gira', 4, (t) => tocar(t, '#girar')],
    ['recarga', 5, (t) => t.p.reload({ waitUntil: 'domcontentloaded' }).catch(() => {})], ['cierra y vuelve', 5, async (t) => { await t.p.close(); await t.abrir(); }], ['atrás', 4, (t) => t.p.goBack({ timeout: 2000 }).catch(() => {}).then(() => t.p.goto(URLR, { waitUntil: 'domcontentloaded' }).catch(() => {}))],
    ['sin señal un rato', 5, async (t) => { await t.ctx.setOffline(true); await tocar(t, '#disparo'); await dormir(1200); await tocar(t, '#disparo'); await dormir(600); await t.ctx.setOffline(false); }], ['saca y cierra al instante', 5, async (t) => { await tocar(t, '#disparo'); await dormir(azar() * 500); await t.p.close(); await t.abrir(); }], ['toca reintentar', 4, (t) => tocar(t, '.cola-chip button')]];
  const total = cosas.reduce((a, c) => a + c[1], 0);
  await Promise.all(tel.map(async (t) => { while (Date.now() < fin) { let x = azar() * total, c = cosas.find((k) => (x -= k[1]) < 0) || cosas[0]; hechos[c[0]] = (hechos[c[0]] || 0) + 1; await c[2](t); await dormir(150 + azar() * 500); } }));
  /* vuelve la señal: cada uno abre de nuevo, como al otro día */
  bd.castigo = 0; await Promise.all(tel.map(async (t) => { await t.ctx.setOffline(false); await t.p.close().catch(() => {}); await t.abrir(); }));
  const pend = (t) => t.p.evaluate(() => new Promise((ok) => { const q = indexedDB.open('ce-cola', 1); q.onsuccess = () => { try { const g = q.result.transaction('pend').objectStore('pend').getAll(); g.onsuccess = () => ok(g.result.map((r) => r.estado || 'en viaje')); } catch (e) { ok([]); } }; q.onerror = () => ok(['?']); })).catch(() => ['?']);
  let q = []; for (let k = 0; k < 14; k++) { await dormir(2000); q = (await Promise.all(tel.map(pend))).flat(); if (!q.length) break; await Promise.all(tel.map((t) => t.p.evaluate(() => dispatchEvent(new Event('online'))).catch(() => {}))); }
  const leer = async (k) => (await Promise.all(tel.map((t) => t.p.evaluate((x) => JSON.parse(localStorage.getItem(x) || '[]'), k)))).flat(), sacadas = await leer('qa:sacadas'), pedidas = await leer('qa:pedidas'), enteras = [...bd.album.keys()].filter((k) => !k.endsWith('-min.jpg'));
  console.log('  hizo:', JSON.stringify(hechos)); console.log('  la red:', JSON.stringify(bd.golpes)); console.log(`  sacadas ${sacadas.length} · en el rollo ${enteras.length} · en el respaldo ${bd.resp.size}`);
  af(sacadas.length > 40 && Object.keys(bd.golpes).length >= 6, 'pasó de todo', sacadas.length);
  af(!q.length, 'no quedó ninguna trabada en un teléfono', q.join());
  const faltan = sacadas.filter((k) => !bd.album.has(k)); af(!faltan.length, 'todas las sacadas están en el rollo', faltan.length + ' ' + faltan[0]);
  const sinResp = sacadas.filter((k) => !bd.resp.has(k)); af(!sinResp.length, 'y todas en el respaldo', sinResp.length);
  const demas = enteras.filter((k) => !pedidas.includes(k)); af(!demas.length && new Set(enteras).size === enteras.length, 'ninguna de más', demas.length);
  af([...bd.album.values(), ...bd.resp.values()].every((n) => n > 500), 'ninguna vacía ni cortada');
  af([...bd.rollos.values()].every((r) => r.n <= CUPO), 'nadie pasó de 24');
  const reservas = [...bd.disparos.keys()].filter((k) => !bd.album.has(k)); af(!reservas.length, 'ningún lugar gastado por una foto que no está', reservas.length);
  await Promise.all(tel.map((t) => t.p.reload({ waitUntil: 'domcontentloaded' }).catch(() => {}))); await dormir(3500);
  const cuenta = await Promise.all(tel.map((t) => t.p.evaluate(() => { const c = document.querySelector('#cRestan'); return c ? +c.textContent : 0; }))); const debe = tel.map((t) => CUPO - (bd.rollos.get('mono-telefono-' + t.i) || { n: 0 }).n);
  af(cuenta.join() === debe.join(), 'y a cada uno le dice bien cuántas le quedan', `${cuenta} · debía ${debe}`);
  /* cierra el navegador y vuelve justo cuando la nube no contesta: igual saca */
  const usadas = (x) => (bd.rollos.get('mono-telefono-' + x.i) || { n: 0 }).n;
  if (!tel.some((x) => usadas(x) < CUPO - 4)) { const x = await uno(TEL); tel.push(x); await x.p.waitForSelector('#disparo', { timeout: 30000 }); await dormir(1500); }      // si los seis gastaron todo, llega uno nuevo
  { const t = tel.find((x) => usadas(x) < CUPO - 4), antes = (bd.rollos.get('mono-telefono-' + t.i) || { n: 0 }).n; bd.sin = true; await t.p.close(); await t.abrir(); const ok = await t.p.waitForSelector('#disparo', { timeout: 15000 }).then(() => 1).catch(() => 0);
    const dice = ok && await t.p.evaluate(() => +document.querySelector('#cRestan').textContent); af(ok && dice === CUPO - antes, 'si vuelve cuando la nube no contesta, la cámara abre igual y con su cuenta', `${dice} · debía ${CUPO - antes}`);
    await dormir(1500); await tocar(t, '#disparo'); await dormir(1800); const guardada = (await pend(t)).length; bd.sin = false; for (let k = 0; k < 25 && (await pend(t)).length; k++) { await t.p.evaluate(() => dispatchEvent(new Event('online'))).catch(() => {}); await dormir(700); }
    af(guardada === 1 && (bd.rollos.get('mono-telefono-' + t.i) || { n: 0 }).n === antes + 1, 'y la que sacó sube sola cuando vuelve', guardada); }
  /* alguien cierra el rollo sin querer y lo reabre: la foto rechazada entra sola */
  const t0 = tel.find((t) => (bd.rollos.get('mono-telefono-' + t.i) || { n: 0 }).n < CUPO - 1), habia = bd.album.size; bd.ev.cerrado = true; await tocar(t0, '#disparo'); await dormir(3500);
  const estado = await pend(t0); bd.ev.cerrado = false; await dormir(500); af(estado.join() === 'rechazada' && bd.album.size === habia, 'con el rollo cerrado, la foto queda guardada en el teléfono', estado.join());
  await t0.p.evaluate(() => new Promise((ok) => { const q = indexedDB.open('ce-cola', 1); q.onsuccess = () => { const d = q.result.transaction('pend', 'readwrite'), o = d.objectStore('pend'), g = o.getAll(); g.onsuccess = () => g.result.forEach((x) => o.put({ ...x, negada: Date.now() - 6 * 60000 })); d.oncomplete = ok; }; }));
  await t0.p.reload({ waitUntil: 'domcontentloaded' }); for (let k = 0; k < 10 && (await pend(t0)).length; k++) await dormir(700);
  af(!(await pend(t0)).length && bd.album.size > habia, 'y si lo reabren entra sola, sin que nadie haga nada');
  af(!errores.length, 'sin errores', [...new Set(errores)].slice(0, 3).join(' | '));
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
