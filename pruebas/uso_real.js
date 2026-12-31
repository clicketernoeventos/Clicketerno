/* EL USO DE VERDAD: volver otro día, recargar, ir atrás, dos fiestas en el
   mismo teléfono y el código equivocado. Las demás pruebas usan siempre un
   teléfono recién estrenado, y por eso no vieron que el dueño, al volver,
   caía en una fiesta como cliente y sin puerta (31/12/2026).
   "Volver otro día" = pestaña nueva en el mismo teléfono: queda lo guardado
   y se pierde lo de la sesión, que es donde vive la clave de dueño. */
const { chromium } = require('playwright'); const { crearFake } = require('./fakesb.js');
const B = 'http://127.0.0.1:8099', MAE = 'Dueno-de-Prueba'; let fallas = 0;
const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + String(d).replace(/\s+/g, ' ').slice(0, 220)}`); };
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const ev = (codigo, nombre, camara, mas) => ({ codigo, nombre, fecha: dia(1), tipo: 'XV', tono: '#A8C8EA', vence: dia(90), moderar: false, cerrado: false, portada: null, consignas: null, creado: 1, acepto: 1, camara, cupo_fotos: 24, revela_en: null, revelado: false, cupo_invitados: 150, ...mas });
const evs = [ev('QUI-ROLLO1', 'Fiesta Uno', true), ev('QUI-MURO11', 'Fiesta Uno', false), ev('CUM-ROLLO2', 'Fiesta Dos', true, { fecha: dia(9) })];
const claves = { 'QUI-ROLLO1': 'AAA111', 'QUI-MURO11': 'AAA111', 'CUM-ROLLO2': 'BBB222' }, rollos = {}; let escritos = 0, muchas = [];
async function telefono(br, movil = true) {
  const c = await br.newContext({ viewport: movil ? { width: 390, height: 780 } : { width: 1280, height: 800 }, hasTouch: movil }); await crearFake('ok').instalar(c);
  await c.addInitScript(() => sessionStorage.removeItem('ce:panelviejo'));
  await c.route('**/rest/v1/**', async (r) => {
    const q = r.request(), u = decodeURIComponent(q.url()), k = q.headers()['x-clave'] || '', J = (s, b) => r.fulfill({ status: s, contentType: 'application/json', body: b === undefined ? '' : JSON.stringify(b) });
    const b = q.method() === 'GET' ? {} : JSON.parse(q.postData() || '{}'), puede = (x) => !!k && (k === MAE || claves[x] === k), e = evs.find((x) => x.codigo === b.p_codigo);
    if (u.includes('/rpc/ce_quien_soy')) return J(200, { llego_la_clave: !!k, es_maestra: k === MAE, puede_editar: puede(b.p_codigo) });
    if (u.includes('/rpc/ce_evento_publico')) return J(200, e || null);
    if (u.includes('/rpc/ce_camara_stats')) return J(200, { fotos: 3, invitados: 2, revelado: false });
    if (u.includes('/rpc/ce_mi_rollo')) { const x = rollos[b.p_token] = rollos[b.p_token] || { nombre: b.p_nombre, disparos: 0 }; return J(200, { token: b.p_token, nombre: x.nombre, disparos: x.disparos, cupo: 24, camara: true, cerrado: e.cerrado, revelado: e.revelado, revela_en: null }); }
    if (u.includes('/rpc/ce_album_de')) return J(200, { mias: [], todas: [], total_fotos: 0, total_invitados: 0 });
    if (u.includes('/rpc/ce_items_de')) return J(200, b.p_codigo === 'QUI-MURO11' ? muchas.slice(b.p_desde, b.p_desde + b.p_cuanto) : []);
    if (u.includes('/rpc/')) return J(200, []);
    /* la base de verdad comprueba la clave en cada fila de la tabla y corta a los 3 segundos */
    if (u.includes('/ce_items') && q.method() !== 'POST' && muchas.length > 270 && !/[?&](id|estado)=/.test(u)) return J(500, { code: '57014', message: 'canceling statement due to statement timeout' });
    if (u.includes('/ce_items')) { if (q.method() !== 'GET') escritos++; return J(q.method() === 'GET' ? 200 : 201, /estado=eq\.pendiente/.test(u) ? muchas.filter((x) => x.estado === 'pendiente') : muchas.filter((x) => u.includes('id=eq.' + x.id + '&'))); }
    if (u.includes('/ce_eventos')) { const c1 = (u.match(/codigo=eq\.([^&]+)/) || [])[1]; return q.method() === 'GET' ? J(200, evs.filter((x) => (!c1 || x.codigo === c1) && puede(x.codigo))) : J(204); }
    return J(200, []);
  });
  return c;
}
const abrir = async (c, u) => { const p = await c.newPage(); p.on('pageerror', (e) => af(false, 'sin errores: ' + u, e.message)); p.on('dialog', (d) => d.accept()); await p.goto(B + u); await listo(p); return p; };
const listo = async (p) => { await p.waitForFunction(() => { const a = document.querySelector('#app'); return a && a.innerText.trim() && !/^(Cargando|Entrando|Un segundo)/i.test(a.innerText.trim()); }, null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(250); };
const txt = (p) => p.evaluate(() => document.querySelector('#app').innerText);
const malo = /algo se cort|no cargó|\bundefined\b|\bnull\b|\bNaN\b/i;

(async () => {
  const br = await chromium.launch(); let p, t;
  const seccion = async (n, f) => { console.log('\n' + n); try { await f(); } catch (e) { af(false, n + ': se cortó', e.message); } };

  const DUE = await telefono(br);
  await seccion('EL DUEÑO, OTRO DÍA', async () => {
    p = await abrir(DUE, '/panel#dueno'); await p.fill('#cla', MAE); await p.click('#entrar'); await p.waitForSelector('#nueva'); af((await p.$$('.fiesta')).length === 2, 'entra y ve sus dos fiestas');
    await p.evaluate(() => localStorage.setItem('ce:claves', JSON.stringify({ 'QUI-ROLLO1': 'AAA111', 'QUI-MURO11': 'AAA111' })));   // creó la Uno desde acá
    await p.reload(); await listo(p); af(!!(await p.$('#nueva')), 'recargar no lo saca'); await p.close();
    p = await abrir(DUE, '/panel'); af(!!(await p.$('#cla')) && !(await p.$('#cod')), 'al volver le pide su clave, no cae en una fiesta', await txt(p));
    await p.fill('#cla', MAE); await p.click('#entrar'); await p.waitForSelector('#nueva'); af(true, 'y llega a "Nueva fiesta"'); await p.close();
    p = await abrir(DUE, '/panel#f/QUI-ROLLO1'); af(!!(await p.$('#soyYo')), 'si el teléfono le reabre una fiesta, tiene "Entrar como dueño" a la vista'); await p.click('#soyYo'); await p.fill('#cla', MAE); await p.click('#entrar'); await p.waitForSelector('#nueva'); af(true, 'y entra'); await p.close();
  });

  const CLI = await telefono(br);
  await seccion('EL CLIENTE, OTRO DÍA', async () => {
    p = await abrir(CLI, '/panel#entrar/QUI-ROLLO1+QUI-MURO11/AAA111'); await p.waitForSelector('.tarj'); await p.close();
    p = await abrir(CLI, '/panel'); t = await txt(p); af(/Fiesta Uno/i.test(t) && !/dueño|Borrar|Nueva fiesta/i.test(t), 'vuelve directo a su fiesta, sin nada del dueño', t);
    await p.click('#otraFiesta'); await p.waitForSelector('#cod'); await p.click('#cambio'); await p.close();
    p = await abrir(CLI, '/panel'); af(/Fiesta Uno/i.test(await txt(p)), 'haber tocado "Soy Click Eterno" de curioso no lo deja afuera'); await p.close();
    p = await abrir(CLI, '/panel#entrar/CUM-ROLLO2/BBB222'); await p.waitForSelector('.tarj'); await p.close();
    p = await abrir(CLI, '/panel'); af((await p.$$('.fiesta')).length === 2, 'con dos fiestas, elige cuál'); await p.close();
    claves['QUI-ROLLO1'] = claves['QUI-MURO11'] = 'CCC333';
    p = await abrir(CLI, '/panel#f/QUI-ROLLO1'); af(!!(await p.$('#cla')) && !malo.test(await txt(p)), 'si el dueño le rehizo el acceso, le pide el nuevo', await txt(p)); await p.close();
    p = await abrir(CLI, '/panel#entrar/QUI-ROLLO1+QUI-MURO11/CCC333'); await p.waitForSelector('.tarj'); af(true, 'y con el link nuevo entra'); await p.close();
  });

  /* cada puerta del panel: abre, se puede recargar, reabrir otro día y volver */
  await seccion('CADA BOTÓN DEL PANEL', async () => {
    for (const [quien, c] of [['cliente', CLI], ['dueño', DUE]]) {
      const nueva = async (u) => { const x = await c.newPage(); x.on('pageerror', (e) => af(false, quien + ' sin errores en ' + u, e.message)); if (quien === 'dueño') await x.addInitScript((m) => { if (!window.name) { sessionStorage.setItem('ce:maestra', m); sessionStorage.setItem('ce:admin', '1'); window.name = 'x'; } }, MAE); await x.goto(B + u); await listo(x); return x; };
      p = await nueva('/panel#f/QUI-ROLLO1'); await p.waitForSelector('.tarj'); const puertas = await p.$$eval('#app a.fila', (as) => as.map((a) => [a.querySelector('b').textContent, a.getAttribute('href')])); await p.close();
      af(puertas.length >= 7, `${quien}: ${puertas.length} botones`);
      for (const [n, h] of puertas) {
        const x = await nueva('/panel#f/QUI-ROLLO1'); await x.waitForSelector('.tarj'); await x.click(`#app a.fila[href="${h}"]`); await x.waitForTimeout(500); await listo(x); const a = await txt(x);
        const ok1 = !malo.test(a) && !/no encontré|clave/i.test(h.includes('acceso') || h.includes('Ajustes') || h.includes('ajustes') || h.includes('borrar') ? '' : a);
        await x.reload(); await listo(x); await x.waitForTimeout(300); const b = await txt(x); const ok2 = !malo.test(b) && b.trim().length > 20;
        await x.goBack().catch(() => {}); await x.waitForTimeout(400); await listo(x); const d = await txt(x); const ok3 = /Fiesta Uno/i.test(d) && x.url().includes('/panel');
        af(ok1 && ok2 && ok3, `${quien} · ${n}: abre, se recarga y el "atrás" del teléfono vuelve a la fiesta`, `abre:${ok1} recarga:${ok2} atrás:${ok3} ${x.url()} ${(a.match(malo) || b.match(malo) || [''])[0]} ${a.slice(Math.max(0, a.search(malo) - 90), a.search(malo) + 90)}`); await x.close();
        if (h.startsWith('#')) continue;
        const y = await abrir(c, '/' + h); t = await txt(y); af(!malo.test(t) && (await y.evaluate(() => [...document.querySelectorAll('#app button,#app a[href],body>button')].filter((z) => z.offsetParent).length)) > 0, `${quien} · ${n}: reabierto otro día no queda muerto`, t); await y.close();
      }
    }
  });

  const INV = await telefono(br);
  await seccion('EL INVITADO, TODA LA NOCHE', async () => {
    p = await abrir(INV, '/rollo?e=QUI-ROLLO1'); await p.fill('#nombreG', 'Ana'); await p.click('#entrar'); await p.waitForFunction(() => !document.querySelector('#nombreG')); await p.waitForTimeout(400); const n = Object.keys(rollos).length;
    await p.reload(); await listo(p); af(!(await p.$('#nombreG')), 'recarga y sigue con su cámara'); await p.close();
    p = await abrir(INV, '/rollo?e=QUI-ROLLO1'); af(!(await p.$('#nombreG')) && Object.keys(rollos).length === n, 'vuelve a escanear y es la misma cámara, no otra'); await p.close();
    p = await abrir(INV, '/rollo'); t = await txt(p); af(/código/i.test(t), 'si entra sin el QR, le pide el código', t);
    await p.fill('#codigoEv', 'qui muro11'); await p.click('#irEvento'); await p.waitForURL('**/muro#subir/QUI-MURO11', { timeout: 6000 }).catch(() => {}); await listo(p); af(/subir\/QUI-MURO11/.test(p.url()) && !!(await p.$('.sacar-ya')), 'escribe el código del muro en el rollo: lo lleva al muro', p.url()); await p.close();
    p = await abrir(INV, '/muro'); await p.fill('#codInv', 'QUIROLLO1'); await p.click('#entrarInv'); await p.waitForURL('**/rollo?e=QUI-ROLLO1', { timeout: 6000 }).catch(() => {}); await listo(p); af(/rollo\?e=QUI-ROLLO1/.test(p.url()) && !(await p.$('#nombreG')), 'escribe el del rollo en el muro: lo lleva a su cámara, no a un muro que nadie ve', p.url()); await p.close();
    p = await abrir(INV, '/rollo?e=QUI-NOEXIS'); af(/No encontré/i.test(await txt(p)), 'un código que no existe lo dice'); await p.click('#app button'); await p.waitForSelector('#codigoEv'); af(true, 'y lo deja escribir otro'); await p.close();
    p = await abrir(INV, '/muro#subir/QUI-NOEXIS'); await p.waitForSelector('#codInv'); af(true, 'en el muro también'); await p.close();
    p = await abrir(INV, '/muro#subir/QUI-MURO11'); await p.fill('#autor', 'Ana'); await p.click('[data-m="texto"]'); await p.fill('textarea', 'Feliz cumple'); await p.click('#enviar'); await p.waitForTimeout(1200); af(escritos >= 1, 'manda un mensaje'); await p.reload(); await listo(p); af(!!(await p.$('#autor')) || /otra|gracias/i.test(await txt(p)), 'recarga y puede seguir mandando', await txt(p)); await p.close();
    p = await abrir(INV, '/muro#subir/QUI-MURO11'); af((await p.inputValue('#autor')) === 'Ana', 'vuelve y ya sabe su nombre'); await p.close();
    p = await abrir(INV, '/panel'); t = await txt(p); af(/¿Sos invitado\?/.test(t), 'si cae en el panel, le dice que no es ahí'); await p.close();
    evs[0].cerrado = true; p = await abrir(INV, '/rollo?e=QUI-ROLLO1'); t = await txt(p); af(!malo.test(t) && t.length > 20, 'rollo cerrado: se entiende', t); console.log('      «' + t.replace(/\s+/g, ' ').slice(0, 140) + '»'); evs[0].cerrado = false; await p.close();
    evs[1].cerrado = true; p = await abrir(INV, '/muro#subir/QUI-MURO11'); t = await txt(p); af(!malo.test(t) && t.length > 20, 'muro cerrado: se entiende', t); console.log('      «' + t.replace(/\s+/g, ' ').slice(0, 140) + '»'); evs[1].cerrado = false; await p.close();
  });

  await seccion('CON 400 FOTOS EN EL MURO', async () => {
    muchas = Array.from({ length: 400 }, (_, i) => ({ id: 'f' + i, codigo: 'QUI-MURO11', kind: i % 4 ? 'foto' : 'mensaje', autor: 'Inv ' + (i % 90), texto: i % 4 ? '' : 'Hola ' + i, url: i % 4 ? 'https://kuqlqgrwsospwjexodqa.supabase.co/storage/v1/object/public/ce-medios/QUI-MURO11/f' + i + '.jpg' : '', estado: 'aprobado', ts: 1000 + i }));
    const D2 = await telefono(br);
    p = await abrir(D2, '/panel#entrar/QUI-ROLLO1+QUI-MURO11/CCC333'); await p.waitForSelector('.tarj'); await p.waitForFunction(() => /400 recuerdos/.test(document.body.innerText), null, { timeout: 5000 }).catch(() => {}); af(/400 recuerdos/i.test(await txt(p)), 'el cliente ve cuántas hay', (await txt(p)).slice(0, 200)); await p.close();
    p = await abrir(D2, '/muro#album/QUI-MURO11'); await p.waitForSelector('.album .pastillas').catch(() => {}); t = await txt(p); af(/300\s*fotos/i.test(t), 'y su álbum las tiene todas, no "Todavía no hay fotos"', t.slice(0, 160)); await p.close();
    p = await abrir(D2, '/muro#pantalla/QUI-MURO11'); await p.waitForFunction(() => (document.querySelector('#cuenta') || { dataset: {} }).dataset.n === '400', null, { timeout: 6000 }).catch(() => {}); af((await p.getAttribute('#cuenta', 'data-n')) === '400', 'la pantalla abierta desde su compu también'); await p.close();
    evs[1].moderar = true; p = await abrir(D2, '/muro#evento/QUI-MURO11/pModerar'); await p.waitForTimeout(1500);
    muchas.push({ id: 'nueva', codigo: 'QUI-MURO11', kind: 'mensaje', autor: 'Leo', texto: 'Recién mandado', url: '', estado: 'pendiente', ts: 9999 });
    await p.waitForSelector('#cola .espera', { timeout: 14000 }).catch(() => {}); af(/Recién mandado/.test(await txt(p)), 'lo que llega apenas abrió "Aprobar" le aparece, sin esperar a que llegue otro', (await txt(p)).slice(0, 200)); await p.close(); evs[1].moderar = false;
    muchas = [];
  });

  await seccion('LA COMPUTADORA DEL SALÓN', async () => {
    const PC = await telefono(br, false); p = await abrir(PC, '/muro#pantalla/QUI-MURO11'); t = await txt(p); af(/Fiesta Uno/i.test(t) && !malo.test(t), 'la pantalla abre sin clave en una compu ajena', t); await p.click('[data-modo="muro"]'); await p.reload(); await listo(p); af((await p.getAttribute('[data-modo="muro"]', 'aria-pressed')) === 'true', 'y si se recarga en plena fiesta, vuelve al muro y no al cartel'); await p.close();
  });
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message.slice(0, 400)); process.exit(1); });
