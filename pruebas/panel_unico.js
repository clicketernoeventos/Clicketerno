/* EL PANEL ÚNICO (/panel): el dueño crea, el cliente entra con su link y el
   invitado ni lo ve. Con el candado de activación de producción puesto y
   una clave de dueño con minúsculas, que es lo que el rollo rompía. */
const { chromium } = require('playwright'); const { crearFake } = require('./fakesb.js'); const fs = require('fs');
const B = 'http://127.0.0.1:8099', MAE = 'Dueno-de-Prueba', FOTOS = process.env.FOTOS; let fallas = 0, nf = 0;
const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
const base = { ev: [], claves: {}, libres: new Set(), dados: 0, cortar: 0, fotos: 0, items: [], caida: false };
const falso = crearFake('ok');
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
async function servir(p) {
  await falso.instalar(p); await p.addInitScript(() => sessionStorage.removeItem('ce:panelviejo'));
  await p.route('**/_drive.json*', (r) => r.fulfill(base.fotos ? { contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ van: 200, son: 212, ts: Date.now() - 4 * 60000 }) } : { status: 400, body: '{}' }));
  await p.route('**/rest/v1/**', async (r) => {
    const q = r.request(), u = decodeURIComponent(q.url()), k = q.headers()['x-clave'] || '', J = (s, b) => r.fulfill({ status: s, contentType: 'application/json', body: b === undefined ? '' : JSON.stringify(b) });
    if (base.caida) return r.abort('failed');
    const c = q.method() === 'POST' ? JSON.parse(q.postData() || '{}') : {}, puede = (x) => !!k && (k === MAE || base.claves[x] === k);
    const no = (m) => J(403, { code: '28000', details: null, hint: null, message: m });
    if (u.includes('/rpc/ce_quien_soy')) return J(200, { llego_la_clave: !!k, es_maestra: k === MAE, puede_editar: puede(c.p_codigo) });
    if (u.includes('/rpc/ce_evento_publico')) return J(200, base.ev.find((e) => e.codigo === c.p_codigo) || null);
    if (u.includes('/rpc/ce_crear_codigo')) { if (k !== MAE) return no('Sin permiso'); const n = 'CE-GEN' + (++base.dados); base.libres.add(n); return J(200, { codigo: n }); }
    if (u.includes('/rpc/ce_cambiar_clave')) { if (!puede(c.p_codigo)) return no('Clave incorrecta'); base.claves[c.p_codigo] = c.p_nueva; return J(200, null); }
    if (u.includes('/rpc/ce_camara_stats')) return J(200, { fotos: base.fotos, invitados: base.fotos ? 7 : 0, revelado: false });
    if (u.includes('/rpc/ce_items_de')) return J(200, base.items.slice(c.p_desde, c.p_desde + c.p_cuanto));
    if (u.includes('/rpc/ce_respaldo_estado')) return puede(c.p_codigo) && base.fotos ? J(200, { en_respaldo: 212, faltan_en_el_muro: 0, faltan_en_el_rollo: 3 }) : no('clave');
    if (u.includes('/rest/v1/ce_items?')) return J(500, { code: '57014', message: 'por la tabla y con clave la base corta' });
    if (u.includes('/rest/v1/ce_eventos')) {
      if (q.method() === 'POST') {
        if (!base.libres.delete(q.headers()['x-activacion'])) return no('Para crear el evento hace falta un código de activación');
        if (base.ev.some((e) => e.codigo === c.codigo)) return J(409, { code: '23505', message: 'duplicate key' });
        base.ev.push(c); base.claves[c.codigo] = k; if (base.cortar-- > 0) return r.abort('failed'); return J(201);
      }
      const cod = (u.match(/codigo=eq\.([^&]+)/) || [])[1];
      if (q.method() === 'PATCH') { if (!puede(cod)) return no('no'); Object.assign(base.ev.find((e) => e.codigo === cod), JSON.parse(q.postData())); return J(204); }
      return J(200, base.ev.filter((e) => (!cod || e.codigo === cod) && puede(e.codigo)));
    }
    return r.fallback();
  });
}
async function telefono(br, ancho = 390) { const ctx = await br.newContext({ viewport: { width: ancho, height: 844 }, hasTouch: true }); const p = await ctx.newPage(); p.on('pageerror', (e) => af(false, 'sin errores JS', e.message)); await servir(p); return p; }
const txt = (p) => p.evaluate(() => document.querySelector('#app').innerText);
async function mirar(p, n) {
  await p.waitForTimeout(350);
  const m = await p.evaluate(() => ({ ancho: document.documentElement.scrollWidth - innerWidth, chicos: [...document.querySelectorAll('#app button,#app .btn,#app .fila,#app input:not([hidden]):not([type=checkbox])')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.textContent || b.id) }));
  af(m.ancho <= 0 && !m.chicos.length, `${n}: entra en la pantalla y se toca bien`, JSON.stringify(m));
  if (FOTOS) await p.screenshot({ path: `${FOTOS}/p${String(nf++).padStart(2, '0')}-${n.replace(/\W+/g, '_')}.png`, fullPage: true });
}
const hasta = (p, s) => p.waitForSelector(s, { timeout: 8000 });
async function llenar(p, { nom, fec, prod, gen }) { await p.fill('#nom', nom); await p.fill('#fec', fec); await p.click(`[data-p="${prod}"]`); if (gen) await p.fill('#gen', gen); if (!(await p.isChecked('#ace'))) await p.check('#ace'); await p.click('#crear'); }

(async () => {
  const br = await chromium.launch(); const p = await telefono(br, 360);
  console.log('\nEL DUEÑO');
  await p.goto(B + '/muro.html#panel/dueno'); await p.waitForURL('**/panel**'); await hasta(p, '#cla');
  af(!(await p.$('#cod')), 'la entrada vieja del muro lo lleva al panel, y solo le pide la clave');
  await mirar(p, 'entrada del dueño');
  await p.fill('#cla', 'cualquiera'); await p.click('#entrar'); await hasta(p, '.error'); af(/no es/.test(await txt(p)), 'una clave mala se dice claro');
  await p.fill('#cla', MAE); await p.click('#entrar'); await hasta(p, '#nueva'); await mirar(p, 'lista vacía');
  af(await p.evaluate((m) => !JSON.stringify(localStorage).includes(m), MAE), 'la clave de dueño no queda guardada en el teléfono');
  await p.click('#nueva'); await hasta(p, '#crear'); await p.click('#crear');
  af(/Falta el nombre/.test(await txt(p)), 'si falta algo, dice qué'); await mirar(p, 'nueva fiesta');
  await llenar(p, { nom: 'Los 15 de Prueba', fec: dia(-1), prod: 'los dos', gen: '100' }); af(/ya pasó/.test(await txt(p)), 'no deja una fecha pasada');
  await llenar(p, { nom: 'XV 2/01', fec: dia(2), prod: 'los dos', gen: '100' }); af(/van a leer "XV 2\/01"/.test(await txt(p)) && !base.ev.length, 'un nombre que es una fecha lo pregunta antes de crear');
  base.cortar = 1;                                   // se crea, pero la respuesta no llega
  await llenar(p, { nom: 'Los 15 de Prueba', fec: dia(2), prod: 'los dos', gen: '100' }); await hasta(p, '.acceso');
  af(base.ev.length === 2 && base.ev.filter((e) => e.camara).length === 1, 'crea rollo y muro sin pedir código, aun con un corte', JSON.stringify(base.ev.map((e) => e.codigo)));
  const R = base.ev.find((e) => e.camara), M = base.ev.find((e) => !e.camara);
  af(base.claves[R.codigo] === base.claves[M.codigo] && base.claves[R.codigo] !== MAE, 'los dos con la misma clave, que no es la del dueño');
  af(R.cupo_invitados === 230 && R.fecha === dia(2) && R.vence > R.fecha && M.tipo === 'XV', 'con lugar de sobra para cien, y la fecha bien', JSON.stringify(R));
  af(R.revela_en === new Date(dia(3) + 'T12:00:00-03:00').toISOString(), 'el rollo nace con hora: se revela solo al otro día a las 12', R.revela_en);
  await p.waitForTimeout(400); const t = await txt(p); af(/FALTAN 2 DÍAS/i.test(t) && /MURO EN VIVO/i.test(t) && /ROLLO ETERNO/i.test(t), 'los muestra juntos, como una fiesta'); await mirar(p, 'ficha del dueño');
  await p.click('.acceso a'); await hasta(p, '#cop'); await mirar(p, 'acceso');
  const men = decodeURIComponent((await p.getAttribute('#mandar', 'href')).split('text=')[1]); const link = men.match(/https:\S+/)[0]; af(link.includes('#entrar/') && !men.includes(MAE), 'el mensaje al cliente lleva su link, sin la clave del dueño');
  await p.goto(B + '/panel.html#qr/' + R.codigo); await hasta(p, '#qr img[src]'); await mirar(p, 'QR');
  af(decodeURIComponent(await p.getAttribute('a.btn', 'href')).includes('https://clicketerno.com.ar/rollo?e=' + R.codigo), 'el QR del rollo abre el rollo');
  R.revela_en = null; await p.goto(B + '/panel.html#f/' + R.codigo); await p.reload(); await hasta(p, '.tarj'); await p.waitForTimeout(400); af(!!R.revela_en && /Todas juntas, el .* del mediodía/.test(await txt(p)), 'y a uno viejo sin hora se la pone al abrirlo', R.revela_en);
  await p.goto(B + '/panel.html#fiestas'); await hasta(p, '.fiesta'); af((await p.$$('.fiesta')).length === 1, 'en la lista es una sola fiesta'); await mirar(p, 'lista');

  console.log('\nQUIEN CONTRATÓ');
  const c = await telefono(br); await c.goto(B + '/panel.html' + link.slice(link.indexOf('#'))); await hasta(c, '.tarj'); await c.waitForTimeout(500);
  af(!(await c.evaluate((k) => location.href.includes(k), base.claves[R.codigo])), 'entra con el link, y la clave no queda en la dirección');
  af(!/Borrar|Acceso del cliente|Fiestas/.test(await txt(c)), 've su fiesta y nada del dueño'); await mirar(c, 'ficha del cliente');
  await c.reload(); await hasta(c, '.tarj'); af(true, 'la próxima vez entra solo');
  base.fotos = 212; base.items = [{ id: 'a', estado: 'pendiente' }, { id: 'b', estado: 'aprobado' }];
  await c.reload(); await hasta(c, '.fila i:not([hidden])'); af(/212 fotos de 7 invitados/.test(await txt(c)), 've cuántas fotos van y qué falta aprobar'); await c.waitForTimeout(400); af(/212 copias\. 3 todavía están viajando/.test(await txt(c)) && /Google Drive: 200 de 212, sigue copiando/.test(await txt(c)), 've las copias de seguridad, contadas y sin decir "al día" si falta', (await txt(c)).slice(0, 400)); 
  await c.click(`a[href="#revelar/${R.codigo}"]`); await hasta(c, '#si'); af(!R.revelado, 'revelar pregunta antes'); await mirar(c, 'revelar');
  await c.click('#si'); await c.waitForFunction(() => /Avisar por WhatsApp/.test(document.body.innerText)); af(base.ev.find((e) => e.camara).revelado === true, 'y revela'); await mirar(c, 'reveladas');
  await c.goto(B + '/rollo.html#ev/' + R.codigo); await hasta(c, '.atras'); await c.click('.atras'); await c.waitForURL('**/panel#f/**'); await hasta(c, '.tarj'); af(true, 'del rollo vuelve a la ficha');
  await c.goto(B + '/muro.html#evento/' + M.codigo + '/pAjustes'); await hasta(c, '.atras'); af(await c.isVisible('#pAjustes'), 'Ajustes del muro abre en Ajustes'); await c.click('.atras'); await c.waitForURL('**/panel#f/**'); await hasta(c, '.tarj'); af(true, 'del muro también vuelve a la ficha');

  const d = await telefono(br); await d.goto(B + '/panel.html'); await hasta(d, '#cod'); await mirar(d, 'entrada del cliente');
  await d.fill('#cod', R.codigo.toLowerCase().replace('-', '')); await d.fill('#cla', base.claves[R.codigo].toLowerCase()); await d.click('#entrar'); await hasta(d, '.tarj'); af(true, 'con código y clave en minúscula también entra');

  console.log('\nLO QUE FALLA');
  const vieja = base.claves[R.codigo]; p.on('dialog', (x) => x.accept());
  await p.goto(B + '/panel.html#acceso/' + R.codigo); await hasta(p, '#otra'); await p.click('#otra'); await p.waitForTimeout(900);
  af(base.claves[R.codigo] !== vieja && base.claves[M.codigo] === base.claves[R.codigo], 'un acceso perdido se rehace, en los dos');
  /* el dueño vuelve otro día: tiene guardadas las claves de sus fiestas, pero no la de dueño */
  const o = await p.context().newPage(); await servir(o); await o.goto(B + '/panel.html'); await o.waitForSelector('#cla, .tarj'); af(!(await o.$('.tarj')) && !(await o.$('#cod')), 'el dueño que vuelve ve su entrada, no la fiesta como cliente');
  await o.fill('#cla', MAE); await o.click('#entrar'); await hasta(o, '#nueva'); af(true, 'y con su clave llega a la lista con "Nueva fiesta"'); await o.close();
  const e = await telefono(br); await e.goto(B + '/panel.html#entrar/' + R.codigo + '/' + vieja); await hasta(e, '.error'); af(/ya no sirve/.test(await txt(e)), 'el link viejo lo explica');
  base.caida = true; await p.goto(B + '/panel.html?x#fiestas'); await hasta(p, '#otra'); af(/No hay señal/.test(await txt(p)), 'sin señal lo dice y deja reintentar'); base.caida = false; await p.click('#otra'); await hasta(p, '.fiesta'); af(true, 'y al volver la señal, carga');

  console.log('\nLAS DOS FORMAS DE VER LAS FOTOS, AL CREAR');
  for (const [modo, vivo, otra] of [['juntas', false, ''], ['vivo', true, ''], ['vivo', true, '04:30'], ['juntas', false, '20:00']]) {
    const n = await telefono(br); await n.addInitScript((m) => sessionStorage.setItem('ce:maestra', m), MAE); await n.goto(B + '/panel.html#nueva'); await hasta(n, '#nom'); const nom = `Fiesta ${modo} ${otra.replace(':', 'h') || 'x'}`, man = dia(4);
    await n.fill('#nom', nom); await n.fill('#fec', dia(3)); await n.click('[data-p="los dos"]'); await n.fill('#gen', '100'); await n.check('#ace'); await n.click(`[data-m="${modo}"]`);
    const pr = await n.inputValue('#hora'); if (!otra) af(pr === man + 'T12:00' && /12:00 del mediodía/.test(await n.innerText('#horaR')), `${modo}: viene puesto el mediodía siguiente, y lo dice`, pr + ' ' + await n.innerText('#horaR')); else await n.fill('#hora', man + 'T' + otra);
    if (modo === 'vivo' && !otra) await mirar(n, 'crear en vivo'); await n.click('#crear');
    if (otra === '04:30') { await hasta(n, '#err:not([hidden])'); af(/se cierra la cámara para todos/.test(await n.innerText('#err')) && !base.ev.some((x) => x.nombre === nom), 'si la hora puede cortar la fiesta, lo pregunta antes', await n.innerText('#err')); await n.click('#crear'); }
    await hasta(n, '.tarj'); const x = base.ev.find((y) => y.nombre === nom && y.camara), h = new Date(`${man}T${otra || '12:00'}:00-03:00`).toISOString(); af(x && x.revelado === vivo && x.revela_en === h && base.ev.filter((y) => y.nombre === nom).length === 2, `se crea: ${modo} ${otra || '12:00'}`, JSON.stringify(x)); await n.close(); }

  console.log('\nEL NOMBRE, UNA VEZ PARA LOS DOS');
  { const par = [R.codigo, M.codigo], de = () => base.ev.filter((x) => par.includes(x.codigo)).map((x) => x.nombre); for (const x of par) { const v = base.ev.find((y) => y.codigo === x); v.nombre = 'XV 2'; v.fecha = dia(1); base.claves[x] = 'NOM777'; }
    const n = await telefono(br); await n.goto(`${B}/panel.html#entrar/${par.join('+')}/NOM777`); await hasta(n, 'a[href^="#nombre/"]'); await n.click('a[href^="#nombre/"]'); await hasta(n, '#nom'); await mirar(n, 'nombre');
    let corta = true; await n.route('**/rest/v1/ce_eventos*', (r) => corta && r.request().method() === 'PATCH' && r.request().url().includes(M.codigo) && /Delfina/.test(r.request().postData()) ? r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"no"}' }) : r.fallback());
    await n.fill('#nom', 'Los 15 de Delfina'); await n.click('#si'); await hasta(n, '#err:not([hidden])'); af(de().every((x) => x === 'XV 2'), 'si falla en uno, no queda a medias', de().join());
    corta = false; await n.click('#si'); await hasta(n, '.tarj'); af(de().every((x) => x === 'Los 15 de Delfina') && (await n.$$('.tarj h2')).length >= 2, 'cambia en el rollo y en el muro, y siguen juntos', de().join()); await mirar(n, 'fiesta con nombre nuevo'); await n.close(); }

  console.log('\nEL INVITADO');
  const i = await telefono(br); await i.goto(B + '/rollo.html'); await hasta(i, '#irEvento'); af(!(await i.$('#crear')), 'la portada del rollo es para el invitado'); await mirar(i, 'portada rollo');
  await i.goto(B + '/muro.html'); await hasta(i, '#codInv'); af(!/due[ñn]o|Panel del/.test(await txt(i)), 'la del muro también'); await i.waitForTimeout(900); await mirar(i, 'portada muro');
  await i.fill('#codInv', M.codigo); await i.click('#entrarInv'); await hasta(i, '.sacar-ya'); await i.waitForTimeout(900); af(!(await i.isVisible('#enviar')), 'enviar no aparece hasta que hay algo para enviar'); await mirar(i, 'invitado muro');
  await i.click('[data-m="texto"]'); af(await i.isVisible('#enviar'), 'con un mensaje, sí');
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message.slice(0, 400)); process.exit(1); });
