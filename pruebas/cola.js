/* ══════════════════════════════════════════════════════════════════
   LA COLA DE SUBIDAS: UNA FOTO QUE FALLA NO SE PIERDE

   Antes (medido el 14/12/2026): si las tres tentativas fallaban, la foto
   quedaba solo en la memoria de la pestaña; el invitado recargaba y se
   perdía. En el rollo, además, se devolvía el lugar del cupo. Ahora cada
   envío se guarda en el teléfono (IndexedDB) ANTES de salir y se borra
   solo cuando la nube confirmó.

   Lo que se mide acá:
     · una subida que falla del todo queda guardada, y sobrevive a recargar
     · el cartelito avisa, y "Reintentar" la manda y lo limpia
     · un "ya existe" en el reintento es un éxito (no duplica nada)
     · una negativa de la fiesta (400) queda aparte, con salida manual
     · lo que subió bien NO deja nada guardado
     · el rollo conserva la foto Y el lugar del cupo, y un 400 sí lo devuelve
     · un filtro que la base no conoce se anota con el más parecido
   ══════════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8099';
const COD = 'QUI-COLA01';

const fallas = [];
const mal = m => { fallas.push(m); console.log('  ✗ ' + m); };
const bien = m => console.log('  ✓ ' + m);
const titulo = t => console.log('\n─── ' + t + ' ───');
const ok = (c, b, m) => (c ? bien(b) : mal(m || b));

const JPG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0a' +
  'HBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAKAAoBAREA/8QAHwAAAQUBAQEB' +
  'AQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1Fh' +
  'ByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZ' +
  'WmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXG' +
  'x8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/APn+iiiiiiiiiiiv/9k=',
  'base64');

const cola = p => p.evaluate(() => new Promise(res => {
  const q = indexedDB.open('ce-cola', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('pend', { keyPath: 'id' });
  q.onerror = () => res(null);
  q.onsuccess = () => {
    const r = q.result.transaction('pend').objectStore('pend').getAll();
    r.onsuccess = () => res(r.result.map(x => ({ id: x.id, estado: x.estado, conBlob: !!x.blob, bytes: x.blob ? x.blob.size : 0 })));
    r.onerror = () => res(null);
  };
}));

/* ═════════════ EL MURO ═════════════ */
async function muro(browser, subida) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const est = { subidas: [], filas: [], modo: subida };   // modo: 'cae' | 'ok' | '409' | '400'
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/cdnjs.cloudflare.com/**', r => r.fulfill({ status: 200, contentType: 'application/javascript',
    body: 'window.QRCode=function(n){n.innerHTML="";};window.QRCode.CorrectLevel={M:0};' }));
  await p.route('**/storage/v1/object/ce-respaldo/**', r => {
    est.respaldos = est.respaldos || []; est.orden = est.orden || [];
    est.respaldos.push(r.request().url().split('/ce-respaldo/')[1]); est.orden.push('R');
    if (est.respModo === 'cae') return r.abort('connectionfailed');
    if (est.respModo === '400') return r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"no existe el depósito"}' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"ok"}' });
  });
  await p.route('**/storage/v1/object/ce-medios/**', r => {
    est.orden = est.orden || []; est.orden.push('A'); est.subidas.push(r.request().url().split('/ce-medios/')[1]);
    if (est.modo === 'cae') return r.abort('connectionfailed');
    if (est.modo === '409') return r.fulfill({ status: 400, contentType: 'application/json', body: '{"statusCode":"409","error":"Duplicate","message":"The resource already exists","code":"KeyAlreadyExists"}' });
    if (est.modo === '400') return r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"fiesta cerrada"}' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"ok"}' });
  });
  await p.route('**/storage/v1/object/public/ce-medios/**', r => r.fulfill({ status: 200, contentType: 'image/jpeg', body: JPG }));
  await p.route('**/kuqlqgrwsospwjexodqa.supabase.co/rest/v1/**', r => {
    const req = r.request(), u = req.url();
    if (u.includes('ce_eventos')) return r.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify([{ codigo: COD, nombre: 'Fiesta de la cola', fecha: '2026-12-20', tono: '#D9AE72', moderar: false, cerrado: false, creado: 1 }]) });
    if (u.includes('ce_items') && req.method() === 'POST') {
      let f = {}; try { f = JSON.parse(req.postData() || '{}'); } catch (e) {}
      est.filas.push(f);
      return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await p.goto(BASE + '/muro.html#subir/' + COD, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  return { ctx, p, est, errs };
}
const mandar = async p => {
  await p.setInputFiles('#file', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: JPG });
  await p.waitForTimeout(1200);
  await p.fill('#autor', 'La tía Nélida');
  await p.click('#enviar');
};
const esperaLibre = p => p.waitForSelector('.cola-chip button[data-a=reintentar]:not([disabled])', { timeout: 30000 });
const recargarYSalir = async p => { await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(600); await p.evaluate(() => { location.hash = '#invitado'; }); await p.waitForTimeout(600); };
const chip = p => p.evaluate(() => { const c = document.querySelector('.cola-chip'); return c ? c.innerText : null; });

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

  titulo('muro: falla del todo, sobrevive a recargar y se manda sola');
  {
    const { ctx, p, est, errs } = await muro(browser, 'cae');
    await mandar(p);
    await p.waitForTimeout(14000);                       // las tres tentativas
    const q1 = await cola(p);
    ok(q1 && q1.length === 1 && q1[0].conBlob && q1[0].bytes > 0, 'la foto quedó guardada en el teléfono (con su archivo)', 'no quedó nada guardado: ' + JSON.stringify(q1));
    const texto = (await p.evaluate(() => document.body.innerText)).toLowerCase();
    ok(/guardada en tu tel/.test(texto), 'y se le dice que quedó guardada', 'no le dice que quedó guardada: ' + texto.slice(0, 120));
    ok(est.filas.length === 0, 'no se anotó nada en la base mientras no subió el archivo');
    await recargarYSalir(p);
    const q2 = await cola(p);
    ok(q2 && q2.length === 1, 'recargar la página NO la pierde', 'al recargar se perdió: ' + JSON.stringify(q2));
    const c = await chip(p);
    ok(c && /1 recuerdo sin subir/.test(c) && /Reintentar/.test(c) && /Guardar en el tel/.test(c),
      'el cartelito avisa "1 recuerdo sin subir" y ofrece reintentar y guardar', 'cartelito: ' + c);

    est.modo = 'ok';                                      // vuelve la señal
    await esperaLibre(p); await p.getByRole('button', { name: /Reintentar ahora/ }).click();
    await p.waitForTimeout(2500);
    const q3 = await cola(p);
    ok(q3 && q3.length === 0, 'al volver la señal se manda y la cola queda vacía', 'sigue en la cola: ' + JSON.stringify(q3));
    ok(est.filas.length === 1 && est.filas[0].autor === 'La tía Nélida', 'llegó a la base una vez, con su autor', 'filas: ' + JSON.stringify(est.filas.map(f => f.autor)));
    ok(!(await chip(p)), 'y el cartelito desaparece');
    ok(!errs.length, 'sin errores de JS', errs[0]);
    await ctx.close();
  }

  titulo('muro: se manda sola cuando vuelve la señal (evento "online")');
  {
    const { ctx, p, est } = await muro(browser, 'cae');
    await mandar(p); await p.waitForTimeout(14000);
    est.modo = 'ok';
    await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await p.waitForTimeout(2500);
    const q = await cola(p);
    ok(q && q.length === 0 && est.filas.length === 1, 'sin tocar nada, al volver la señal se sube y se anota', JSON.stringify({ q, filas: est.filas.length }));
    await ctx.close();
  }

  titulo('muro: tocar "Enviar" de nuevo no la duplica');
  {
    const { ctx, p, est } = await muro(browser, 'cae');
    await mandar(p); await p.waitForTimeout(14000);
    est.modo = 'ok';
    await p.click('#enviar'); await p.waitForTimeout(2500);
    const rutas = new Set(est.subidas.map(r => r.split('.')[0].replace(/-min$/, '')));
    ok(rutas.size === 1, 'el segundo intento va al MISMO nombre de archivo (mismo id)', 'rutas distintas: ' + [...rutas].join(', '));
    ok(est.filas.length === 1, 'y se anota una sola fila', 'filas: ' + est.filas.length + ' ' + JSON.stringify(est.filas.map(f => f.id)) + ' subidas ' + est.subidas.join(','));
    const q = await cola(p);
    ok(q && q.length === 0, 'la cola queda vacía', JSON.stringify(q));
    await ctx.close();
  }

  titulo('muro: un "ya existe" en el reintento es un éxito');
  {
    const { ctx, p, est } = await muro(browser, 'cae');
    await mandar(p); await p.waitForTimeout(14000);
    est.modo = '409';                                     // el archivo ya había llegado; se perdió la respuesta
    await recargarYSalir(p);
    await esperaLibre(p); await p.getByRole('button', { name: /Reintentar ahora/ }).click(); await p.waitForTimeout(2500);
    const q = await cola(p);
    ok(q && q.length === 0 && est.filas.length === 1, 'se toma por subida, se anota y se limpia', JSON.stringify({ q, filas: est.filas.length }));
    await ctx.close();
  }

  titulo('muro: si la fiesta dice que NO, queda aparte con salida manual');
  {
    const { ctx, p, est } = await muro(browser, 'cae');
    await mandar(p); await p.waitForTimeout(14000);
    est.modo = '400';
    await recargarYSalir(p);
    await esperaLibre(p); await p.getByRole('button', { name: /Reintentar ahora/ }).click(); await p.waitForTimeout(2500);
    const q = await cola(p);
    ok(q && q.length === 1 && q[0].estado === 'rechazada', 'queda marcada como rechazada y NO se pierde', JSON.stringify(q));
    const c = await chip(p);
    ok(c && /no se pudo subir/.test(c) && /Guardar en el tel/.test(c) && /Descartar/.test(c), 'el cartelito ofrece guardarla en el teléfono o descartarla', 'cartelito: ' + c);
    const n0 = est.subidas.length; await p.waitForTimeout(500);
    ok(est.subidas.length === n0, 'y no se vuelve a insistir sola con una negativa');
    const descarga = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await p.getByRole('button', { name: /Guardar en el tel/ }).click();
    const d = await descarga;
    ok(d && /\.jpg$/.test(d.suggestedFilename()), 'guardar en el teléfono baja el archivo .jpg', 'no hubo descarga');
    await p.getByRole('button', { name: /Descartar/ }).click(); await p.waitForTimeout(500);
    const q2 = await cola(p);
    ok(q2 && q2.length === 0, 'descartar la saca de la cola', JSON.stringify(q2));
    await ctx.close();
  }

  titulo('muro: lo que subió bien no deja nada guardado');
  {
    const { ctx, p, est } = await muro(browser, 'ok');
    await mandar(p); await p.waitForTimeout(3000);
    const q = await cola(p);
    ok(q && q.length === 0 && est.filas.length === 1, 'subió y la cola quedó vacía', JSON.stringify({ q, filas: est.filas.length }));
    ok(!(await chip(p)), 'y no hay cartelito');
    await ctx.close();
  }

  titulo('muro: si la saca de la vista previa, no se manda por su cuenta');
  {
    const { ctx, p, est } = await muro(browser, 'cae');
    await mandar(p); await p.waitForTimeout(14000);
    await p.click('.previa .x'); await p.waitForTimeout(400);
    const q = await cola(p);
    ok(q && q.length === 0, 'quitar la foto la saca también de la cola', JSON.stringify(q));
    await ctx.close();
  }

  /* ═════════════ EL ROLLO ═════════════ */
  const CUPO = 24;
  async function rollo(modo, rechazaFiltro) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] });
    const p = await ctx.newPage();
    const est = { tomar: 0, devueltas: 0, subidas: [], filtros: [], modo, disparos: 0 };
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/kuqlqgrwsospwjexodqa.supabase.co/**', async route => {
      const u = route.request().url();
      const cuerpo = () => { try { return JSON.parse(route.request().postData() || '{}'); } catch (e) { return {}; } };
      const json = (b, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) });
      if (u.includes('/rest/v1/ce_eventos')) return json([{ codigo: 'TEST-1', nombre: 'Fiesta', tono: '#D9AE72', camara: true, cerrado: false }]);
      if (u.includes('/rpc/ce_quien_soy')) return json({ llego_la_clave: false, es_maestra: false });
      if (u.includes('/rpc/ce_mi_rollo')) return json({ token: 'tok', nombre: 'Ana', disparos: est.disparos, cupo: CUPO, camara: true, cerrado: false, revelado: false, revela_en: null });
      if (u.includes('/rpc/ce_tomar_foto')) {
        const f = cuerpo().p_filtro; est.filtros.push(f);
        if (rechazaFiltro && !['natural', 'clasico', 'bn', 'flash', 'dorado'].includes(f))
          return json({ message: 'Filtro inválido', code: '22023' }, 400);
        est.tomar++; est.disparos++;
        return json({ restantes: CUPO - est.disparos });
      }
      if (u.includes('/storage/v1/object/ce-respaldo/')) {
        est.respaldos = est.respaldos || []; est.orden = est.orden || [];
        est.respaldos.push(u); est.orden.push('R');
        if (est.respModo === 'cae') return route.abort('failed');
        if (est.respModo === '400') return route.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"no existe"}' });
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{"Key":"ok"}' });
      }
      if (u.includes('/storage/v1/object/ce-rollos/')) {
        est.orden = est.orden || []; est.orden.push('A');
        est.subidas.push(u);
        if (est.modo === 'una') { est.trabada = est.trabada || u; if (u === est.trabada) return route.abort('failed'); }
        if (est.modo === 'cae') return route.abort('failed');
        if (est.modo === '400') return route.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"cerrado"}' });
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
      if (u.includes('/rpc/ce_devolver_foto')) { est.devueltas++; est.disparos = Math.max(0, est.disparos - 1); return json({ devueltas: 1 }); }
      if (u.includes('/rpc/ce_album_de')) return json({ revelado: false, mias: [], todas: [], total_fotos: 0, total_invitados: 0 });
      return route.fulfill({ status: 404, body: 'no mockeado' });
    });
    await p.goto(BASE + '/rollo.html?e=TEST-1', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => localStorage.setItem('ce:rollo:TEST-1', JSON.stringify({ token: 'tok', nombre: 'Ana' })));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);
    return { ctx, p, est, errs };
  }
  const contador = p => p.evaluate(() => Number((document.querySelector('#cRestan') || {}).textContent));

  titulo('rollo: la subida falla del todo → la foto Y el lugar quedan');
  {
    const { ctx, p, est, errs } = await rollo('cae');
    ok(!!(await p.$('#disparo')), 'abre la cámara');
    await p.click('#disparo'); await p.waitForTimeout(14000);
    const q = await cola(p);
    ok(q && q.length === 1 && q[0].conBlob, 'la foto quedó guardada en el teléfono', JSON.stringify(q));
    ok(est.devueltas === 0, 'NO se devuelve el lugar del cupo (la foto existe)', 'devolvió ' + est.devueltas);
    ok((await contador(p)) === CUPO - 1, 'el contador baja: la foto se sacó', 'contador ' + (await contador(p)));
    const c = await chip(p);
    ok(c && /1 foto sin subir/.test(c), 'el aviso dice "1 foto sin subir"', 'aviso: ' + c);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
    ok((await cola(p) || []).length === 1, 'y recargar no la pierde');
    const mini = await p.evaluate(() => { const c = document.querySelector('.cola-chip'); if (!c) return null; const r = c.getBoundingClientRect(), cruza = (q) => [...document.querySelectorAll(q)].some((n) => { const z = n.getBoundingClientRect(); return n.offsetParent && !(z.right <= r.left || z.left >= r.right || z.bottom <= r.top || z.top >= r.bottom); }); return { t: c.innerText, alto: r.height, tapa: cruza('.camara button, .camara label') }; });
    ok(mini && !mini.tapa && mini.alto >= 44 && /reintentar|subiendo/i.test(mini.t), 'en la cámara el aviso se lee, se toca para reintentar y no tapa ningún botón', JSON.stringify(mini));

    est.modo = 'ok';
    const antes = est.tomar;
    await p.waitForTimeout(6500);                          // que termine la vuelta que arrancó sola al recargar
    await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(3000);
    const q2 = await cola(p);
    ok(q2 && q2.length === 0, 'al volver la señal se sube sola y la cola queda vacía', JSON.stringify(q2));
    ok(est.tomar === antes, 'reintentar NO gasta otra foto del cupo', 'gastó ' + (est.tomar - antes));
    const rutas = new Set(est.subidas.map(u => u.split('?')[0].replace(/-min\.jpg$/, '.jpg')));   // la miniatura va al lado
    ok(rutas.size === 1, 'siempre a la misma ruta reservada', [...rutas].join(' | '));
    ok(!errs.length, 'sin errores de JS', errs[0]);
    await ctx.close();
  }

  titulo('rollo: si la nube dice que NO (400), se devuelve el lugar como siempre');
  {
    const { ctx, p, est } = await rollo('400');
    await p.click('#disparo'); await p.waitForTimeout(3000);
    ok(est.devueltas === 1, 'se devuelve el lugar del cupo', 'devueltas ' + est.devueltas);
    ok((await contador(p)) === CUPO, 'el contador vuelve a ' + CUPO, 'contador ' + (await contador(p)));
    /* desde el 30/12/2026 la foto rechazada NO se tira: queda para guardarla a mano */
    { const q = (await cola(p)) || []; ok(q.length === 1 && q[0].estado === 'rechazada', 'la foto queda guardada en el teléfono y no insiste', JSON.stringify(q.map((x) => x.estado))); }
    await ctx.close();
  }

  titulo('rollo: lo que sube bien no deja nada guardado');
  {
    const { ctx, p } = await rollo('ok');
    await p.click('#disparo'); await p.waitForTimeout(2500);
    ok(((await cola(p)) || []).length === 0, 'cola vacía');
    ok(!(await chip(p)), 'sin cartelito');
    await ctx.close();
  }

  titulo('rollo: UNA foto trabada no frena a las de atrás, y con la señal de vuelta no se espera');
  {
    const { ctx, p, est } = await rollo('una');
    for (let i = 0; i < 3; i++) { await p.click('#disparo'); await p.waitForTimeout(700); }
    await p.waitForTimeout(14000);
    ok(((await cola(p)) || []).length === 1, 'quedan guardadas solo la trabada, las otras dos subieron', JSON.stringify(await cola(p)));
    est.modo = 'ok'; await p.waitForTimeout(16000);
    ok(((await cola(p)) || []).length === 0, 'y la trabada se reintenta sola, sin esperar los 30 segundos');
    await ctx.close();
  }

  titulo('rollo: los filtros nuevos y la base que todavía no los conoce');
  {
    const { ctx, p, est } = await rollo('ok', true);
    const ids = await p.$$eval('.filtro-op', bs => bs.map(b => b.dataset.f));
    ok(['descartable', 'polaroid', 'cine', 'verano'].every(f => ids.includes(f)) && ids.length === 9, 'la tira tiene los 9 filtros (5 de siempre + 4 nuevos)', ids.join(','));
    await p.evaluate(() => { document.querySelector('#filtroChip, .filtro-chip') && document.querySelector('#filtroChip, .filtro-chip').click(); });
    await p.waitForTimeout(300);
    await p.$eval('.filtro-op[data-f=descartable]', b => b.click());
    await p.waitForTimeout(300);
    const sello = await p.$eval('#selloV', e => ({ op: getComputedStyle(e).opacity, t: e.textContent }));
    ok(sello.op === '1' && /^'\d\d \d\d \d\d$/.test(sello.t), 'Descartable muestra la fecha estampada en el visor: ' + sello.t, JSON.stringify(sello));
    await p.click('#disparo'); await p.waitForTimeout(2500);
    ok(est.filtros[0] === 'descartable' && est.filtros[1] === 'clasico' && est.tomar === 1,
      'la base rechaza "descartable" y se anota con el más parecido ("clasico"): la foto no se pierde', JSON.stringify(est.filtros));
    ok(((await cola(p)) || []).length === 0, 'y subió');
    await ctx.close();
  }

  /* Desde el 30/12/2026 salen A LA PAR (la copia larga primero): de a una
     atrás de la otra el invitado esperaba el doble. Lo que se sigue exigiendo
     es que el envío no se dé por cerrado sin la copia. */
  titulo('muro: la foto sale al respaldo y al álbum a la par');
  {
    const { ctx, p, est } = await muro(browser, 'ok');
    await mandar(p); await p.waitForTimeout(4000);
    const o = (est.orden || []).join('');
    ok(est.respaldos && est.respaldos.length >= 2, 'subió el archivo y su ficha al respaldo (' + (est.respaldos || []).length + ')', 'respaldos: ' + JSON.stringify(est.respaldos));
    ok(o[0] === 'R' && o.includes('A'), 'la copia larga primero y las dos llegan: ' + o, 'orden: ' + o);
    ok(est.filas.length === 1, 'y se anotó en la base');
    ok(((await cola(p)) || []).length === 0, 'sin nada pendiente');
    await ctx.close();
  }

  titulo('muro: el álbum cae pero el respaldo ya la tiene');
  {
    const { ctx, p, est } = await muro(browser, 'cae');
    await mandar(p); await p.waitForTimeout(14000);
    ok(est.respaldos && est.respaldos.length >= 1, 'la foto ya estaba en el respaldo aunque el álbum no anduvo', 'respaldos: ' + JSON.stringify(est.respaldos));
    ok(((await cola(p)) || []).length === 1, 'y en el teléfono sigue guardada para reintentar');
    await ctx.close();
  }

  titulo('muro: el respaldo falla por la señal, el álbum no se frena y se completa solo');
  {
    const { ctx, p, est } = await muro(browser, 'ok');
    est.respModo = 'cae';
    await mandar(p); await p.waitForTimeout(9000);
    ok(est.filas.length === 1, 'la foto llegó igual al álbum', 'filas: ' + est.filas.length);
    const q1 = await cola(p);
    ok(q1 && q1.length === 1, 'queda anotada para completar el respaldo', JSON.stringify(q1));
    ok(!(await chip(p)), 'y no molesta con el cartel (el invitado ya la ve subida)');
    est.respModo = 'ok';
    await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await p.waitForTimeout(4000);
    ok(((await cola(p)) || []).length === 0, 'al volver la señal el respaldo se completa y la cola queda vacía');
    ok(est.filas.length === 1, 'sin duplicar nada en el álbum', 'filas: ' + est.filas.length);
    await ctx.close();
  }

  titulo('muro: si el respaldo no existe todavía (SQL sin correr), el álbum anda igual');
  {
    const { ctx, p, est } = await muro(browser, 'ok');
    est.respModo = '400';
    await mandar(p); await p.waitForTimeout(4000);
    ok(est.filas.length === 1, 'la foto llegó al álbum', 'filas: ' + est.filas.length);
    ok(((await cola(p)) || []).length === 0, 'sin cola trabada');
    await mandar(p).catch(() => {}); await p.waitForTimeout(3000);
    const n = (est.respaldos || []).length;
    ok(n <= 6, 'dejó de insistir con el respaldo en la sesión (' + n + ' intentos)', 'intentos: ' + n);
    await ctx.close();
  }

  await browser.close();
  console.log(fallas.length ? `\n${fallas.length} FALLAS` : '\n✓ Sin fallas');
  process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.log('SE CORTÓ: ' + e.stack); process.exit(1); });
