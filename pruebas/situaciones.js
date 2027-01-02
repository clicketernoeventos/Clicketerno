/* SITUACIONES DE UNA FIESTA: teléfonos raros, no redes raras (eso es mono.js).
   Cada invitado tiene un problema distinto y lo suyo tiene que entrar igual,
   o la pantalla le tiene que decir claro qué pasó.  node pruebas/situaciones.js */
const { chromium } = require('playwright');
const B = 'http://127.0.0.1:8099', COD = 'QUI-SITU01';
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok ? '' : ' → ' + String(d).slice(0, 260)}`); };
const hasta = async (f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await Promise.resolve(f()).catch(() => 0)) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };
const roto = () => { const no = () => { throw new DOMException('no', 'SecurityError'); }; Object.defineProperty(window, 'localStorage', { get: no }); Object.defineProperty(window, 'sessionStorage', { get: no }); };
const sinBase = () => { IDBFactory.prototype.open = function () { const q = {}; setTimeout(() => { q.error = new DOMException('lleno', 'QuotaExceededError'); if (q.onerror) q.onerror({ target: q, preventDefault() {} }); }, 5); return q; }; };
const reloj = (d) => { const N = Date, c = d * 864e5; window.Date = class extends N { constructor(...a) { if (a.length) super(...a); else super(N.now() + c); } static now() { return N.now() + c; } }; };
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const tel = async (ruta, guion, arg) => {
    const c = await br.newContext({ viewport: { width: 390, height: 780 }, permissions: ['camera'] }), bd = { fotos: new Map(), resp: 0, items: [], n: 0 }, p = await c.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept()); if (guion) await p.addInitScript(guion, arg);
    await c.route('**/*.supabase.co/**', (r) => { const q = r.request(), u = q.url(), J = (x, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch (e) {}
      const ev = { codigo: COD, nombre: 'Situaciones', fecha: '2027-01-02', tono: '#A8C8EA', camara: ruta.startsWith('/rollo'), cupo_fotos: 24, moderar: false, cerrado: false, revelado: false, creado: 1 };
      if (/ce_evento_publico/.test(u)) return J(ev); if (/\/ce_eventos/.test(u)) return J([ev]);
      if (/ce_mi_rollo/.test(u)) return J({ token: b.p_token, nombre: b.p_nombre, disparos: bd.n, cupo: 24, camara: true, cerrado: false, revelado: false });
      if (/ce_tomar_foto/.test(u)) { bd.n++; return J({ restantes: 24 - bd.n }); }
      const s = /object\/(ce-medios|ce-rollos|ce-respaldo)\/(.+)$/.exec(u); if (s && q.method() === 'POST') { if (s[1] === 'ce-respaldo') bd.resp++; else bd.fotos.set(s[2], (q.postDataBuffer() || '').length); return J({ Key: 'ok' }); }
      if (/ce_items$|ce_items\?/.test(u) && q.method() === 'POST') { bd.items.push(b); return J([], 201); } return J([]); });
    await p.goto(B + ruta, { waitUntil: 'domcontentloaded' }); return { c, p, bd, errs, dice: () => p.innerText('body') };
  };
  const ROLLO = '/rollo.html?e=' + COD, MURO = '/muro.html#subir/' + COD;
  const entrar = async (t) => { await t.p.fill('#nombreG', 'Ana'); await t.p.click('#entrar'); return t.p.waitForSelector('#disparo', { timeout: 15000 }).then(() => 1, () => 0); };
  const pg = await br.newPage(), jpg = async (w, h) => Buffer.from(await pg.evaluate(([w, h]) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); for (let i = 0; i < 400; i++) { x.fillStyle = `hsl(${i * 37},60%,50%)`; x.fillRect((i * 997) % w, (i * 613) % h, w / 8, h / 8); } return k.toDataURL('image/jpeg', 0.95).split(',')[1]; }, [w, h]), 'base64');
  const FOTO = { name: 'a.jpg', mimeType: 'image/jpeg', buffer: await jpg(1600, 1200) }, ENORME = { name: 'b.jpg', mimeType: 'image/jpeg', buffer: await jpg(8064, 6048) };
  const saca = async (n, guion, arg) => { const t = await tel(ROLLO, guion, arg), e = await entrar(t); if (e) { await t.p.waitForTimeout(1500); await t.p.click('#disparo'); } const ok = e && await hasta(() => [...t.bd.fotos.keys()].some((k) => !/-min/.test(k))); af(ok, n, `entró ${e} · ${t.errs.join()} · ${(await t.dice()).replace(/\s+/g, ' ')}`); await t.c.close(); };
  const manda = async (n, guion, arg, f = FOTO) => { const t = await tel(MURO, guion, arg); await t.p.waitForSelector('#file', { state: 'attached', timeout: 15000 }); await t.p.setInputFiles('#file', f); await t.p.waitForTimeout(f === ENORME ? 4000 : 1200); await t.p.click('#enviar', { timeout: 15000 }).catch(() => {}); const ok = await hasta(() => t.bd.items.length === 1 && t.bd.fotos.size >= 1); af(ok, n, `${t.errs.join()} · ${(await t.dice()).replace(/\s+/g, ' ')}`); await t.c.close(); };
  const sinCam = (como) => { if (como === 'no existe') Object.defineProperty(navigator, 'mediaDevices', { get: () => undefined }); else navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('x', como)); };
  const nativa = async (n, como) => { const t = await tel(ROLLO, sinCam, como), e = await entrar(t); const avisa = await hasta(async () => /No pude prender la cámara/i.test(await t.dice()), 6000); const [ch] = await Promise.all([t.p.waitForEvent('filechooser', { timeout: 6000 }).catch(() => null), t.p.click('#disparo').catch(() => {})].slice(0, 2)); if (ch) await ch.setFiles(FOTO); const ok = ch && await hasta(() => t.bd.fotos.size >= 1); af(e && avisa && ok, n, `entró ${e} avisa ${avisa} abre ${!!ch} sube ${ok} ${t.errs.join()}`); await t.c.close(); };
  await Promise.all([
    nativa('rollo: dijo que NO al permiso de la cámara → usa la del teléfono y entra', 'NotAllowedError'),
    nativa('rollo: abrió el QR adentro de otra app, sin cámara → lo mismo', 'no existe'),
    nativa('rollo: otra app tiene tomada la cámara → lo mismo', 'NotReadableError'),
    saca('rollo: teléfono sin lugar para guardar → la foto sube igual', sinBase),
    saca('rollo: navegador que no deja guardar nada → la foto sube igual', roto),
  ]);
  await Promise.all([
    saca('rollo: teléfono con la fecha un año atrasada', reloj, -365), saca('rollo: teléfono con la fecha un año adelantada', reloj, 365),
    manda('muro: teléfono sin lugar para guardar → sube igual', sinBase), manda('muro: navegador que no deja guardar nada → sube igual', roto),
    manda('muro: teléfono con la fecha un año adelantada', reloj, 365),
  ]);
  await Promise.all([
    manda('muro: foto de 48 megapíxeles → entra', null, null, ENORME),
    (async () => { const t = await tel(MURO); await t.p.waitForSelector('#file', { state: 'attached' }); await t.p.setInputFiles('#file', { name: 'rota.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('esto no es una foto') }); await t.p.waitForTimeout(2500); const d = (await t.dice()); await t.p.setInputFiles('#file', FOTO); await t.p.waitForTimeout(1200); await t.p.click('#enviar').catch(() => {}); af(await hasta(() => t.bd.items.length === 1) && !t.errs.length, 'muro: eligió un archivo roto → no se traba y manda otra', t.errs.join() + d.replace(/\s+/g, ' ')); await t.c.close(); })(),
    (async () => { const t = await tel(MURO); await t.p.waitForSelector('#file', { state: 'attached' }); await t.p.evaluate(() => { const i = document.querySelector('#file'), d = new DataTransfer(); const f = new File([new Uint8Array(10)], 'v.mp4', { type: 'video/mp4' }); Object.defineProperty(f, 'size', { value: 90 * 1024 * 1024 }); d.items.add(f); Object.defineProperty(i, 'files', { get: () => [f], configurable: true }); i.dispatchEvent(new Event('change', { bubbles: true })); }); af(await hasta(async () => /50 ?MB|pesa|corto|liviano/i.test(await t.dice()), 6000), 'muro: video demasiado pesado → se lo dice', (await t.dice()).replace(/\s+/g, ' ')); await t.c.close(); })(),
    (async () => { const t = await tel(ROLLO); await entrar(t); await t.p.waitForTimeout(1200); const q = await t.c.newPage(); await q.goto(B + ROLLO, { waitUntil: 'domcontentloaded' }); const ok = await q.waitForSelector('#disparo', { timeout: 15000 }).then(() => 1, () => 0); af(ok && !(await q.$('#nombreG')), 'rollo: escaneó el QR de nuevo → sigue en su cámara, sin otro rollo'); await t.c.close(); })(),
  ]);
  /* Safari en privado: el cajón rechaza archivos (acepta bytes). Se corta la nube, cierra, vuelve: la foto tiene que estar */
  { const t = await tel(MURO, () => { const P = IDBObjectStore.prototype.put, tiene = (v) => v instanceof Blob || (v && typeof v === 'object' && !(v instanceof ArrayBuffer) && Object.values(v).some(tiene)); IDBObjectStore.prototype.put = function (v) { const r = P.call(this, tiene(v) ? { id: v.id } : v); if (tiene(v)) this.transaction.abort(); return r; }; });
    await t.p.waitForSelector('#file', { state: 'attached' }); await t.c.route('**/storage/v1/object/**', (r) => r.abort()); await t.p.setInputFiles('#file', FOTO); await t.p.waitForTimeout(1500); await t.p.click('#enviar'); await t.p.waitForTimeout(7000); await t.p.close(); await t.c.unroute('**/storage/v1/object/**');
    const q = await t.c.newPage(); await q.goto(B + MURO); const ok = await hasta(() => t.bd.items.length === 1, 20000), f = [...t.bd.fotos.entries()].find(([k]) => !/-min/.test(k)); af(ok && f && f[1] > 20000, 'muro: navegación privada de iPhone, se corta y cierra → al volver la foto sube', `${ok} ${f}`); await t.c.close(); }
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
