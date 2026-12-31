/* ═══════════════════════════════════════════════════════════════
   EL MONO, EN EL MURO: SEIS INVITADOS MANDANDO CUALQUIER COSA

   Mandan fotos y mensajes, tocan Enviar dos veces, recargan, cierran a
   mitad de la subida y vuelven, con la red contestando mal de todas las
   formas. Mientras tanto la pantalla del salón está abierta. Al final no
   puede faltar ni repetirse nada, y la pantalla lo tiene que tener.
   Otra tirada:  SEMILLA=7 node pruebas/mono_muro.js
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8099', COD = 'QUI-MONOMU', TEL = 6, DURA = +(process.env.DURA || 30000);
let sem = +(process.env.SEMILLA || 2027); const azar = () => (sem = (sem * 1664525 + 1013904223) % 4294967296) / 4294967296;
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
const ev = { codigo: COD, nombre: 'Mono', fecha: '2027-01-02', tono: '#A8C8EA', moderar: false, cerrado: false, camara: false, creado: 1 };
const bd = { items: [], arch: new Map(), castigo: 0, golpes: {}, dobles: 0 };
async function red(ctx, limpia) {
  await ctx.route('**/kuqlqgrwsospwjexodqa.supabase.co/**', async (route) => {
    const req = route.request(), u = decodeURIComponent(req.url()); let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
    const J = (x, s = 200, h = {}) => route.fulfill({ status: s, contentType: 'application/json', headers: h, body: JSON.stringify(x) }).catch(() => {}); const golpe = (n, f) => { bd.golpes[n] = (bd.golpes[n] || 0) + 1; return f(); };
    if (u.includes('/object/public/')) return route.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPG }).catch(() => {});
    if (bd.sin) return route.abort('failed').catch(() => {});
    if (bd.castigo && azar() < bd.castigo * (limpia ? 0.5 : 1)) { const x = azar();
      if (x < 0.25) return golpe('503', () => J({ message: 'busy' }, 503)); if (x < 0.45) return golpe('429', () => J({ message: 'rate' }, 429)); if (x < 0.55) return golpe('html', () => route.fulfill({ status: 200, contentType: 'text/html', body: '<html>Aceptá las condiciones del wifi</html>' }).catch(() => {}));
      if (x < 0.6) return golpe('cuelga', () => dormir(20000).then(() => route.abort().catch(() => {}))); return golpe('corte', () => route.abort('failed').catch(() => {})); }
    const listo = (x, s = 200) => bd.castigo && azar() < 0.12 ? golpe('respuesta perdida', () => route.abort('failed').catch(() => {})) : J(x, s);
    if (u.includes('ce_evento_publico')) return J(ev); if (u.includes('ce_eventos')) return J([ev]);
    if (u.includes('ce_items_de')) return J(bd.items.slice(b.p_desde || 0, (b.p_desde || 0) + (b.p_cuanto || 1000)));
    if (u.includes('/ce_items')) { if (req.method() === 'POST') { const f = Array.isArray(b) ? b[0] : b; if (ev.cerrado) return J({ code: '28000', message: 'Este muro está cerrado' }, 403);
      if (bd.items.some((i) => i.id === f.id)) { bd.dobles++; return J({ code: '23505', message: 'duplicate key value' }, 409); } bd.items.push({ ...f, estado: f.estado || 'aprobado' }); return listo([], 201); }
      const q = new URL(req.url()).searchParams, id = q.get('id'), des = +(q.get('offset') || 0), lim = +(q.get('limit') || 1000); let l = bd.items.slice(); if (id && id.startsWith('eq.')) l = l.filter((i) => i.id === id.slice(3)); if (/desc/.test(q.get('order') || '')) l.reverse(); return J(l.slice(des, des + lim)); }
    const sube = /\/object\/(ce-medios|ce-respaldo)\/([^?]+)$/.exec(u);
    if (sube && req.method() === 'POST') { const k = sube[1] + '/' + sube[2]; if (bd.arch.has(k)) return J({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists', code: 'KeyAlreadyExists' }, 400); bd.arch.set(k, 1); return listo({ Key: k }); }
    return J({ code: 'PGRST202', message: 'Could not find the function' }, 404);
  });
}
const espia = () => { if (location.protocol === 'about:') return; const put = IDBObjectStore.prototype.put, anotar = (k, v) => { const s = new Set(JSON.parse(localStorage.getItem(k) || '[]')); s.add(v); localStorage.setItem(k, JSON.stringify([...s])); };
  IDBObjectStore.prototype.put = function (v, ...a) { if (v && v.item && v.codigo) { anotar('qa:pedidas', v.id); this.transaction.addEventListener('complete', () => anotar('qa:sacadas', v.id)); } return put.call(this, v, ...a); }; };
const URLM = BASE + '/muro.html#subir/' + COD;
(async () => {
  const br = await chromium.launch(), hechos = {}, errores = [];
  const nueva = async (ctx, url) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errores.push(e.message)); p.on('dialog', (d) => d.accept().catch(() => {})); await p.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {}); return p; };
  const tel = await Promise.all([...Array(TEL)].map(async (_, i) => { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await red(ctx); await ctx.addInitScript(espia); const t = { ctx, i }; t.abrir = async () => { t.p = await nueva(ctx, URLM); }; await t.abrir(); return t; }));
  const salon = await br.newContext({ viewport: { width: 1280, height: 720 } }); await red(salon, true); const tv = await nueva(salon, BASE + '/muro.html#pantalla/' + COD);
  await Promise.all(tel.map((t) => t.p.waitForSelector('#enviar', { state: 'attached', timeout: 30000 }))); bd.castigo = 0.3; const fin = Date.now() + DURA; let n = 0;
  const hay = (t, s) => t.p.$(s).then((e) => (e ? e.isVisible() : false)).catch(() => false), clic = (t, s) => t.p.evaluate((q) => { const b = document.querySelector(q); if (b && !b.disabled) b.click(); }, s).catch(() => {});
  const preparar = async (t) => { if (await hay(t, '#otra')) await clic(t, '#otra'); await dormir(150);
    if (azar() < 0.5) await t.p.setInputFiles('#file', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: JPG }, { timeout: 1500 }).catch(() => {});
    else { await clic(t, '[data-m="texto"]'); await dormir(100); await t.p.evaluate((txt) => { const m = document.querySelector('#msg'); if (m) { m.value = txt; m.dispatchEvent(new Event('input', { bubbles: true })); } }, 'Mensaje ' + ++n).catch(() => {}); }
    await dormir(350); await t.p.evaluate((k) => { void k; const a = document.querySelector('#autor'); if (a) { a.value = 'Mono'; a.dispatchEvent(new Event('input', { bubbles: true })); } }, n).catch(() => {}); };
  const cosas = [['manda', 40, async (t) => { await preparar(t); await clic(t, '#enviar'); await dormir(700); }], ['manda tocando dos veces', 14, async (t) => { await preparar(t); await clic(t, '#enviar'); await clic(t, '#enviar'); await dormir(500); }],
    ['manda y cierra', 12, async (t) => { await preparar(t); await clic(t, '#enviar'); await dormir(azar() * 900); await t.p.close(); await t.abrir(); }], ['recarga', 8, (t) => t.p.reload({ waitUntil: 'domcontentloaded' }).catch(() => {})], ['sin señal un rato', 10, async (t) => { await t.ctx.setOffline(true); await preparar(t); await clic(t, '#enviar'); await dormir(1200); await t.ctx.setOffline(false); }], ['se va a otra pantalla y vuelve', 6, async (t) => { await t.p.evaluate(() => { location.hash = '#invitado'; }).catch(() => {}); await dormir(500); await t.p.goto(URLM).catch(() => {}); }]];
  const total = cosas.reduce((a, c) => a + c[1], 0);
  await Promise.all(tel.map(async (t) => { while (Date.now() < fin) { let x = azar() * total; const c = cosas.find((k) => (x -= k[1]) < 0) || cosas[0]; hechos[c[0]] = (hechos[c[0]] || 0) + 1; await c[2](t); await dormir(150 + azar() * 400); } }));
  bd.castigo = 0; await Promise.all(tel.map(async (t) => { await t.ctx.setOffline(false); await t.p.close().catch(() => {}); await t.abrir(); }));
  const pendientes = (t) => t.p.evaluate(() => new Promise((ok) => { const q = indexedDB.open('ce-cola', 1); q.onsuccess = () => { try { const g = q.result.transaction('pend').objectStore('pend').getAll(); g.onsuccess = () => ok(g.result.map((r) => r.estado || r.falta || 'en viaje')); } catch (e) { ok([]); } }; q.onerror = () => ok(['?']); })).catch(() => ['?']);
  let q = []; for (let k = 0; k < 14; k++) { await dormir(2000); q = (await Promise.all(tel.map(pendientes))).flat(); if (!q.length) break; await Promise.all(tel.map((t) => t.p.evaluate(() => dispatchEvent(new Event('online'))).catch(() => {}))); }
  const leer = async (k) => (await Promise.all(tel.map((t) => t.p.evaluate((x) => JSON.parse(localStorage.getItem(x) || '[]'), k)))).flat(), mandadas = await leer('qa:sacadas'), pedidas = await leer('qa:pedidas'), ids = bd.items.map((i) => i.id);
  console.log('  hizo:', JSON.stringify(hechos)); console.log('  la red:', JSON.stringify(bd.golpes)); console.log(`  mandadas ${mandadas.length} · en el muro ${ids.length} (${bd.items.filter((i) => i.kind === 'foto').length} fotos, ${bd.items.filter((i) => i.kind === 'mensaje').length} mensajes)`);
  af(mandadas.length > 25 && Object.keys(bd.golpes).length >= 6, 'pasó de todo', mandadas.length); af(bd.items.some((i) => i.kind === 'foto') && bd.items.some((i) => i.kind === 'mensaje'), 'fotos y mensajes');
  af(!q.length, 'no quedó nada trabado en un teléfono', q.join()); const faltan = mandadas.filter((k) => !ids.includes(k)); af(!faltan.length, 'todo lo mandado está en el muro', faltan.length);
  af(new Set(ids).size === ids.length && ids.every((k) => pedidas.includes(k)), 'nada repetido ni de más'); const rotas = bd.items.filter((i) => i.kind === 'foto' && !bd.arch.has('ce-medios/' + String(i.url).split('/ce-medios/')[1])); af(!rotas.length, 'ninguna foto sin su archivo', rotas.length);
  const sinResp = mandadas.filter((k) => !bd.arch.has(`ce-respaldo/${COD}/${k}.json`)); af(!sinResp.length, 'todo en el respaldo', sinResp.length);
  const men = bd.items.filter((i) => i.kind === 'mensaje').map((i) => i.texto); af(new Set(men).size === men.length, 'tocar Enviar dos veces no lo manda dos veces', men.length - new Set(men).size);
  let v = 0; for (let k = 0; k < 20; k++) { v = await tv.evaluate(() => +((document.querySelector('#cuenta') || {}).dataset || {}).n || 0).catch(() => 0); if (v === ids.length) break; await dormir(1000); } af(v === ids.length, 'y la pantalla del salón, abierta todo el tiempo, los tiene a todos', `${v} de ${ids.length}`);
  /* lo que encontró el mono, a propósito: no sale por la señal, y el invitado sigue tocando */
  const t0 = tel[0], habia = bd.items.length, senal = async (hay) => { bd.sin = !hay; await t0.ctx.setOffline(!hay); }; await t0.p.goto(URLM); await t0.p.reload({ waitUntil: 'domcontentloaded' }); await t0.p.waitForSelector('#file', { state: 'attached' }); await senal(false);
  await t0.p.setInputFiles('#file', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: JPG }); await dormir(600); const t1 = Date.now(); await clic(t0, '#enviar'); await t0.p.waitForSelector('#otra', { timeout: 20000 }).catch(() => {}); const tardo = Date.now() - t1;
  af(tardo < 4000 && /Todavía no se subió/i.test(await t0.p.innerText('body')), 'sin señal no lo deja esperando y se lo dice grande: "Todavía no se subió"', tardo); await clic(t0, '#otra'); await dormir(10000);
  const cartel = () => t0.p.evaluate(() => { const c = document.querySelector('#sinSubir .cola-chip'); return c ? c.innerText : ''; }); af(/1 recuerdo sin subir/.test(await cartel()) && /Reintentar ahora/i.test(await cartel()), 'y queda a la vista en la pantalla de mandar, con "Reintentar ahora"', await cartel());
  await t0.p.evaluate(() => Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true }));      // wifi sin internet: el teléfono cree que hay señal
  await clic(t0, '[data-m="texto"]'); await t0.p.fill('#msg', 'Una sola vez'); await clic(t0, '#enviar'); await t0.p.waitForFunction(() => { const b = document.querySelector('#enviar'); return document.querySelector('#otra') || (b && !b.disabled); }, null, { timeout: 20000 });
  await clic(t0, '#enviar'); await dormir(400); await clic(t0, '[data-m="captura"]'); await dormir(300);
  af((await pendientes(t0)).length === 2, 'sin señal, la foto sigue guardada aunque pase a "Mensaje", y el mensaje también', (await pendientes(t0)).join()); await senal(true); await t0.p.evaluate(() => dispatchEvent(new Event('online'))); for (let k = 0; k < 25 && (await pendientes(t0)).length; k++) await dormir(700);
  const aviso = await t0.p.waitForFunction(() => /ya se subió lo que faltaba/i.test(document.body.innerText), null, { timeout: 9000 }).then(() => 1).catch(() => 0); af(aviso && !(await cartel()), 'cuando sube, también se lo dice');
  af(bd.items.length === habia + 2 && bd.items.filter((i) => i.texto === 'Una sola vez').length === 1, 'vuelve la señal: entra la foto, y el mensaje una sola vez', bd.items.length - habia);
  af(!errores.length, 'sin errores', [...new Set(errores)].slice(0, 3).join(' | '));
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
