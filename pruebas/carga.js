/* ══════════════════════════════════════════════════════════════════
   CARGA: 30 TELÉFONOS A LA VEZ, CON LA RED FALLANDO. NO SE PIERDE NINGUNA.
   Todos mandan una foto al mismo tiempo contra un Supabase falso que
   tira 503, 429 y cortes al azar (semilla fija) en el respaldo y en el
   álbum. Después vuelve la señal y se cuenta: cada foto tiene que estar
   en el respaldo, en el álbum y en la base, una sola vez.
   ══════════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8099', COD = 'QUI-CARGA1', N = 30;
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAKAAoBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/APn+iiiiiiiiiiiv/9k=', 'base64');
let semilla = 20261214; const azar = () => (semilla = (semilla * 1664525 + 1013904223) % 4294967296) / 4294967296;
const bd = { respaldo: new Set(), album: new Set(), filas: new Map(), fallos: 0, pedidos: 0 };
let castigo = 0.35;                                   // chance de falla por pedido
const falla = r => { bd.fallos++; const x = azar();
  if (x < 0.4) return r.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"busy"}' });
  if (x < 0.7) return r.fulfill({ status: 429, contentType: 'application/json', body: '{"message":"rate"}' });
  return r.abort('connectionfailed'); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const J = (r, s, b) => r.fulfill({ status: s, contentType: 'application/json', body: b });
  await ctx.route('**/cdnjs.cloudflare.com/**', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.QRCode=function(n){n.innerHTML="";};window.QRCode.CorrectLevel={M:0};' }));
  await ctx.route('**/storage/v1/object/public/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPG }));
  await ctx.route('**/storage/v1/object/ce-respaldo/**', r => { bd.pedidos++; if (azar() < castigo) return falla(r);
    const k = r.request().url().split('/ce-respaldo/')[1]; if (/\.json$/.test(k)) return J(r, 200, '{}'); bd.respaldo.add(k); return J(r, 200, '{"Key":"ok"}'); });
  await ctx.route('**/storage/v1/object/ce-medios/**', r => { bd.pedidos++; if (azar() < castigo) return falla(r);
    const k = r.request().url().split('/ce-medios/')[1];
    if (bd.album.has(k)) return J(r, 400, '{"statusCode":"409","error":"Duplicate","message":"The resource already exists","code":"KeyAlreadyExists"}'); bd.album.add(k); return J(r, 200, '{"Key":"ok"}'); });
  await ctx.route('**/kuqlqgrwsospwjexodqa.supabase.co/rest/v1/**', r => {
    const req = r.request(), u = req.url();
    if (u.includes('ce_eventos')) return J(r, 200, JSON.stringify([{ codigo: COD, nombre: 'Carga', fecha: '2026-12-20', tono: '#D9AE72', moderar: false, cerrado: false, creado: 1 }]));
    if (u.includes('ce_items') && req.method() === 'POST') { bd.pedidos++; if (azar() < castigo) return falla(r);
      let f = {}; try { f = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (bd.filas.has(f.id)) return J(r, 409, '{"code":"23505"}'); bd.filas.set(f.id, f); return J(r, 201, '[]'); }
    return J(r, 200, '[]'); });
  const ps = [];
  for (let i = 0; i < N; i++) { const p = await ctx.newPage(); ps.push(p); p.goto(BASE + '/muro.html#subir/' + COD, { waitUntil: 'domcontentloaded' }); }
  await new Promise(r => setTimeout(r, 4000));
  await Promise.all(ps.map(async (p, i) => { try {
    await p.setInputFiles('#file', { name: 'f.jpg', mimeType: 'image/jpeg', buffer: JPG });
    await p.waitForTimeout(1000); await p.fill('#autor', 'Tel ' + i); await p.click('#enviar'); } catch (e) { console.log('  ! tel ' + i + ': ' + e.message.split('\n')[0]); } }));
  await new Promise(r => setTimeout(r, 20000));
  console.log(`  tras la tormenta: respaldo ${bd.respaldo.size}/${N}, álbum ${bd.album.size}/${N}, base ${bd.filas.size}/${N}, fallos inyectados ${bd.fallos}`);
  castigo = 0;                                         // vuelve la señal
  await Promise.all(ps.map(p => p.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {})));
  for (let t = 0; t < 40 && !(bd.respaldo.size >= N && bd.album.size >= N && bd.filas.size >= N); t++) {
    await new Promise(r => setTimeout(r, 1500));
    if (t % 6 === 5) await Promise.all(ps.map(p => p.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {}))); }
  const fin = { r: bd.respaldo.size, a: bd.album.size, b: bd.filas.size };
  console.log(`  al final: respaldo ${fin.r}/${N}, álbum ${fin.a}/${N}, base ${fin.b}/${N}`);
  /* el teléfono suelta su copia un momento DESPUÉS de que llegó todo: se le da hasta 30 s */
  const contar = async () => (await Promise.all(ps.map(p => p.evaluate(() => new Promise(res => { const q = indexedDB.open('ce-cola', 1); q.onsuccess = () => { const g = q.result.transaction('pend').objectStore('pend').getAll(); g.onsuccess = () => res(g.result.length); g.onerror = () => res(-1); }; q.onerror = () => res(-1); })).catch(() => -1)))).reduce((a, b) => a + Math.max(b, 0), 0);
  let pend = await contar(); for (let t = 0; t < 20 && pend; t++) { await new Promise(r => setTimeout(r, 1500)); pend = await contar(); }
  console.log(`  quedaron sin subir en los teléfonos: ${pend}`);
  await browser.close();
  const bien = fin.r === N && fin.a === N && fin.b === N && pend === 0 && bd.fallos > 10;
  console.log(bien ? '\n✓ Sin fallas: no se perdió ninguna foto' : '\n✗ FALLAS: se perdió o quedó algo');
  process.exit(bien ? 0 : 1);
})().catch(e => { console.log('SE CORTÓ: ' + e.stack); process.exit(1); });
