/* La copia de las fotos en Drive (apps-script/copia-fotos.gs.txt), SIN Google:
   una fiesta de 240 fotos en el rollo, el muro, fotos que faltan en el álbum y
   están en el respaldo, y una que todavía está en el teléfono. */
const fs = require('fs'), path = require('path'), vm = require('vm');
let fallas = 0; const es = (c, m, d = '') => { if (!c) fallas++; console.log(`  ${c ? '✓' : '✗'} ${m}${c || d === '' ? '' : ' → ' + d}`); };
const fuente = fs.readFileSync(path.join(__dirname, '../apps-script/copia-fotos.gs.txt'), 'utf8');
es(/var FIESTAS = \[\];/.test(fuente) && /var LLAVE   = 'PEGAR-LLAVE'/.test(fuente), 'en el repo no hay ninguna llave ni código');

const COD = 'QUI-DRIVE1', hoy = new Date().toISOString().slice(0, 10);
const nube = { ev: [{ codigo: COD, nombre: 'Los 15', fecha: hoy }], rollos: [], disparos: [], items: [], arch: new Map(), caida: false, repuestas: [] };
for (let i = 0; i < 24; i++) nube.rollos.push({ token: 't' + i, nombre: 'Inv/' + i });
for (let i = 0; i < 1240; i++) { const ruta = `${COD}/t${i % 24}/foto${i}.jpg`; nube.disparos.push({ id: 'd' + i, ruta, token: 't' + i % 24, ts: 1e12 + i });
  if (i === 7) nube.arch.set('ce-respaldo/' + ruta, 'x'); else if (i !== 9) nube.arch.set('ce-rollos/' + ruta, 'x'); }
nube.items.push({ id: 'v1', kind: 'video', url: `https://x/storage/v1/object/public/ce-medios/${COD}/v1.mp4`, autor: 'Ana', texto: '', ts: 1e12 }, { id: 'm1', kind: 'mensaje', url: '', autor: 'Tía', texto: 'Felices 15', ts: 1e12 });
nube.arch.set(`ce-medios/${COD}/v1.mp4`, 'v');
nube.arch.set(`ce-respaldo/${COD}/v1.json`, '{}');
nube.arch.set(`ce-respaldo/${COD}/perdida.json`, JSON.stringify({ id: 'perdida', autor: 'Leo', texto: 'hola', ts: 1e12, ext: 'jpg' })); nube.arch.set(`ce-respaldo/${COD}/perdida.jpg`, 'p');

const resp = (c, t) => ({ getResponseCode: () => c, getContentText: () => t, getHeaders: () => ({}), getBlob: () => { const b = { n: '', getContentType: () => 'image/jpeg', getBytes: () => [...t], setName(n) { b.n = n; return b; }, getDataAsString: () => t }; return b; } });
let pedidos = 0, fotosJuntas = 0, enteras = [];
function atender(url, op) {
  pedidos++;
  if (url.startsWith('https://clicketerno.com.ar/')) { if (nube.sinPagina) throw new Error('x'); return resp(200, 'ok'); }
  if (nube.caida) throw new Error('sin red');
  if (/object\/list\/ce-rollos$/.test(url)) return resp(nube.deposito || 200, '[]');
  if (op.method === 'post' && /object\/ce-(rollos|medios)\/.*(jpg|mp4)$/.test(url)) { const k = decodeURIComponent(url.split('/object/')[1]); if (nube.arch.has(k)) return resp(409, '{}'); nube.arch.set(k, String.fromCharCode(...[...op.payload].map((c) => String(c).charCodeAt(0)))); nube.repuestas.push(k); return resp(200, '{}'); }
  if (op.headers.apikey !== 'eyJprueba') return resp(401, '{}');
  const u = new URL(url), q = u.searchParams, corta = (l) => resp(200, JSON.stringify(l.slice(+(q.get('offset') || 0), +(q.get('offset') || 0) + 1000)));
  if (u.pathname.endsWith('/ce_eventos')) return corta(nube.ev.filter((e) => (!q.get('codigo') || 'eq.' + e.codigo === q.get('codigo'))
    && q.getAll('fecha').every((f) => f.startsWith('eq.') ? e.fecha === f.slice(3) : f.startsWith('gte.') ? e.fecha >= f.slice(4) : e.fecha <= f.slice(4))));
  const tabla = (/\/(ce_rollos|ce_disparos|ce_items)$/.exec(u.pathname) || [])[1];
  if (tabla) { const cod = q.get('codigo').slice(3), l = { ce_rollos: nube.rollos, ce_disparos: nube.disparos, ce_items: nube.items }[tabla].filter((x) => (x.codigo || COD) === cod);
    if (q.get('limit') !== '1') { enteras.push(cod); return corta(l); }
    return { ...resp(206, JSON.stringify(l.slice(-1).map((x) => ({ id: x.id })))), getHeaders: () => ({ 'Content-Range': `0-0/${l.length}` }) }; }
  if (u.pathname.endsWith('/_drive.json')) { nube.aviso = JSON.parse(op.payload); if (nube.avisoRoto) throw new Error('x'); return resp(200, '{}'); }
  if (u.pathname.includes('/list/ce-respaldo')) { const b = JSON.parse(op.payload), p = 'ce-respaldo/' + b.prefix;
    return resp(200, JSON.stringify([...new Set([...nube.arch.keys()].filter((k) => k.startsWith(p)).map((k) => k.slice(p.length).split('/')[0]))].sort().map((name) => ({ name })).slice(b.offset, b.offset + 1000))); }
  const k = decodeURIComponent(u.pathname.split('/authenticated/')[1]);
  return nube.arch.has(k) ? resp(200, nube.arch.get(k)) : resp(400, '{}');
}
const it = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
function carpeta(nombre) { const c = { nombre, sub: [], arch: [], getFoldersByName: (n) => it(c.sub.filter((x) => x.nombre === n)), searchFolders: (q) => it(c.sub.filter((x) => x.nombre.includes(/'(.+)'/.exec(q)[1]))),
  getUrl: () => 'https://drive/' + nombre, createFolder: (n) => { const x = carpeta(n); c.sub.push(x); return x; }, getFilesByName: (n) => it(c.arch.filter((x) => x.n === n)),
  createFile: (a, t) => { const f = typeof a === 'string' ? { n: a, t } : { n: a.n, t: a.getDataAsString() }; f.getBlob = () => ({ getDataAsString: () => f.t }); f.setContent = (z) => { f.t = z; }; c.arch.push(f); return f; } }; return c; }
const drive = carpeta('raíz'); let disparadores = [];
const props = {}; let mails = [], sinCorreo = false, horaFalsa = 9;
const ctx = vm.createContext({ console: { log: (x) => process.env.VER && console.log(x) }, JSON, Date, DriveApp: drive,
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; }, deleteAllProperties: () => { for (const k in props) delete props[k]; } }) },
  UrlFetchApp: { fetch: atender, fetchAll: (l) => { fotosJuntas = Math.max(fotosJuntas, l.filter((p) => /authenticated/.test(p.url)).length); return l.map((p) => atender(p.url, p)); } },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  MailApp: { sendEmail: (a, b, c) => { if (sinCorreo) throw new Error('cupo'); mails.push({ a, b, c }); } }, Session: { getEffectiveUser: () => ({ getEmail: () => 'yo' }) },
  Utilities: { sleep() {}, formatDate: (d, z, f) => f === 'H' ? String(horaFalsa) : f === 'yyyy-MM-dd' ? d.toISOString().slice(0, 10) : d.toISOString().slice(0, 19).replace('T', ' ').replace(/:/g, '.') },
  ScriptApp: { getProjectTriggers: () => disparadores.slice(), deleteTrigger: (t) => { disparadores = disparadores.filter((x) => x !== t); },
    newTrigger: (f) => ({ timeBased: () => ({ after: () => ({ create: () => disparadores.push({ getHandlerFunction: () => f }) }), everyMinutes: () => ({ create: () => disparadores.push({ getHandlerFunction: () => f }) }) }) }) } });
const correr = (js) => vm.runInContext(js, ctx);
correr(fuente);
let e1 = ''; try { correr('empezar()'); } catch (e) { e1 = e.message; } es(/LLAVE/.test(e1), 'sin completar, lo dice y no arranca', e1);
correr(`LLAVE='eyJprueba'; empezar()`);
const f = drive.sub[0].sub[0], sub = (n) => f.sub.find((x) => x.nombre === n) || { arch: [] }, txt = (n) => (f.arch.find((x) => x.n === n) || {}).t || '';
es(sub('Rollo').arch.length === 1239, 'copia las 1240 menos la que nunca llegó, aunque la base entregue de a mil', sub('Rollo').arch.length);
es(sub('Rollo').arch.some((x) => /foto7|foto7/.test(x.n) || /foto7\.jpg$/.test(x.n)), 'la que falta en el álbum la saca del respaldo');
es(/Rollo: 1239 copiadas de 1240 {2}← {2}FALTAN 1/.test(txt('RESUMEN.txt')), 'el resumen dice cuántas y cuál falta', txt('RESUMEN.txt').slice(0, 120));
es(sub('Muro').arch.some((x) => /mp4$/.test(x.n)) && sub('Muro').arch.some((x) => /NO ESTA EN EL MURO/.test(x.n)), 'del muro, el video y la que se perdió en el camino', sub('Muro').arch.map((x) => x.n).join());
es(nube.aviso && nube.aviso.van === 1241 && nube.aviso.son === 1242, 'y al panel le cuenta cuántas van', JSON.stringify(nube.aviso)); nube.avisoRoto = true;
es(/Felices 15/.test(txt('Mensajes del muro.txt')), 'y los mensajes escritos');
es(sub('Rollo').arch.every((x) => !x.n.includes('/')), 'un nombre raro no rompe el archivo');
es(disparadores.length === 2, 'queda andando sola'); es(mails.length === 1 && /prendido/.test(mails[0].b), 'y lo confirma por mail', mails.map((m) => m.b).join());
es(nube.repuestas.join() === 'ce-rollos/' + nube.disparos[7].ruta, 'la que estaba solo en el respaldo vuelve al álbum', nube.repuestas.join());
const antes = sub('Rollo').arch.length; pedidos = 0; correr('copiar()');
es(sub('Rollo').arch.length === antes && sub('Muro').arch.length === 2, 'la vuelta siguiente no duplica nada', sub('Muro').arch.length); es(pedidos <= 5, 'y si no hubo cambios, ni entra', pedidos);
const luego = (min) => { for (const k in props) if (k[0] !== '_') { const x = JSON.parse(props[k]); x.ts -= min * 60000; props[k] = JSON.stringify(x); } };
nube.arch.set('ce-rollos/' + nube.disparos[9].ruta, 'x'); luego(46); correr('copiar()');
es(sub('Rollo').arch.length === 1240 && !/FALTAN/.test(txt('RESUMEN.txt')), 'cuando llega la que faltaba, la copia');
nube.caida = true; let e2 = ''; try { correr('copiar()'); } catch (e) { e2 = e.message; } nube.caida = false;
es(/sin red/.test(e2) && disparadores.length === 2, 'si se cae la red avisa y sigue probando');
nube.ev[0].nombre = 'Otro nombre'; luego(121); correr('copiar()'); es(drive.sub[0].sub.length === 1, 'cambiar el título no abre otra carpeta');
/* cinco fiestas la misma noche: entran solas, sin tocar nada */
const masDias = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10), de5 = ['A', 'B', 'C', 'D', 'E'].map((x) => 'NOC-' + x + '11111');
const sumar = (cod, n, fecha) => { if (!nube.ev.some((e) => e.codigo === cod)) nube.ev.push({ codigo: cod, nombre: 'Fiesta ' + cod, fecha });
  for (let i = 0; i < n; i++) { const k = nube.disparos.length, ruta = `${cod}/t0/n${k}.jpg`; nube.disparos.push({ codigo: cod, id: 'n' + k, ruta, token: 't0', ts: 1.5e12 + k }); nube.arch.set('ce-rollos/' + ruta, 'x'); } };
const enDrive = (cod) => ((drive.sub[0].sub.find((x) => x.nombre.includes(cod)) || carpeta('')).sub.find((x) => x.nombre === 'Rollo') || { arch: [] }).arch.length;
de5.forEach((c) => sumar(c, 10, hoy)); sumar('NOC-FUTURA', 3, masDias(30)); sumar('NOC-VIEJA1', 3, masDias(-20)); correr('copiar()');
es(de5.every((c) => enDrive(c) === 10), 'cinco fiestas creadas después entran solas', de5.map(enDrive).join());
es(!enDrive('NOC-FUTURA') && !enDrive('NOC-VIEJA1'), 'las de otro mes no gastan tiempo');
enteras = []; pedidos = 0; correr('copiar()'); es(!enteras.length && pedidos <= 14, 'con todas quietas no revisa ninguna', `${enteras} ${pedidos}`);
sumar(de5[2], 4); correr('copiar()'); es(enDrive(de5[2]) === 14 && new Set(enteras).size === 1, 'y entra solo a la que tiene fotos nuevas', [...new Set(enteras)].join());
nube.ev.find((e) => e.codigo === 'NOC-FUTURA').fecha = hoy; correr('copiar()'); es(enDrive('NOC-FUTURA') === 3, 'la que era para más adelante arranca cuando llega el día');
nube.ev.forEach((e) => { e.fecha = '2020-01-01'; }); pedidos = 0; correr('copiar()'); es(disparadores.length === 2 && pedidos <= 3, 'sin fiestas queda esperando la próxima, casi sin gastar', `${disparadores.length} ${pedidos}`);
/* el vigía */
const V = (h, js = 'copiar()') => { horaFalsa = h; mails = []; try { correr(js); } catch (e) {} return mails.map((m) => m.b + '\n' + m.c).join('\n@@\n'); };
V(9); mails = [];
nube.ev.length = 0; nube.disparos.length = 0; nube.items.length = 0; for (const k in props) delete props[k];
nube.ev.push({ codigo: 'VIG-ROLLO1', nombre: 'XV 2/01', fecha: hoy, camara: true, revelado: false, revela_en: null }, { codigo: 'VIG-MURO11', nombre: 'Los 15 de Ana', fecha: hoy, camara: false, cerrado: true }, { codigo: 'VIG-VIVO11', nombre: 'Los 15 de Eva', fecha: hoy, camara: true, revelado: true, revela_en: '2099-01-01T15:00:00Z' });
es(V(9) === '', 'antes de las 10 no molesta'); let m = V(10);
es(/Hoy hay fiestas/.test(m) && /ESTÁ CERRADO/.test(m) && /"XV 2\/01"/.test(m) && /No tiene hora de revelado/.test(m) && /a medida que las sacan/.test(m) && !/YA ESTÁ REVELADO/.test(m), 'la mañana de la fiesta dice qué hay y qué falta configurar', m); es(V(11) === '', 'y una sola vez');
es(V(21, 'latido()') === '', 'si anda todo, el latido no escribe');
nube.caida = true; m = V(22, 'latido()'); es(/Algo no responde/.test(m) && /la base de datos \(no contesta\)/.test(m) && /Para copiarle a Claude/.test(m), 'si se cae la nube avisa a los 5 minutos, con el texto para pasar', m);
es(V(22, 'latido()') === '', 'y no repite el aviso'); nube.caida = false; es(/Ya volvió todo/.test(V(22, 'latido()')), 'cuando vuelve, también avisa');
nube.deposito = 503; es(/el depósito de fotos \(contestó 503\)/.test(V(22, 'latido()')), 'si falla solo el depósito, lo dice'); nube.deposito = 0; V(22, 'latido()');
nube.sinPagina = true; es(/la página/.test(V(22, 'latido()')), 'y si no abre la página'); nube.sinPagina = false; V(22, 'latido()');
es(/ninguna foto/.test(V(23)) && /VIG-ROLLO1/.test(mails[0].c), 'a las 23 sin fotos, avisa que mires el QR');
sumar('VIG-ROLLO1', 6, hoy); for (let i = 0; i < 4; i++) { nube.rollos.push({ codigo: 'VIG-ROLLO1', token: 'q' + i, nombre: 'Quieta ' + i }); nube.disparos.push({ codigo: 'VIG-ROLLO1', id: 'q' + i, ruta: `VIG-ROLLO1/q${i}/z.jpg`, token: 'q' + i, ts: Date.now() - (i < 2 ? 20 : 5) * 60000 }); }
es(V(23) === '', 'dos teléfonos trabados no son una alarma'); nube.disparos.at(-1).ts = nube.disparos.at(-2).ts = Date.now() - 20 * 60000; nube.disparos.push({ codigo: 'VIG-ROLLO1', id: 'q9', ruta: 'VIG-ROLLO1/q0/y.jpg', token: 'q0', ts: Date.now() - 20 * 60000 }); m = V(23);
es(/A varios no les suben/.test(m) && /5 fotos de 4 invitados/.test(m) && /Quieta 3/.test(m), 'cuatro sí, con nombre y qué hacer', m); luego(60); es(V(23) === '', 'una vez por noche');
nube.ev.forEach((e) => { e.fecha = masDias(-1); }); delete props._vigia; m = V(12); es(/Cómo salió/.test(m) && /11 fotos/.test(m) && /FALTA REVELAR/.test(m) && /menos 5/.test(m) && /https:\/\/drive/.test(m), 'al otro día cuenta cómo salió y que falta revelar', m);
nube.ev.forEach((e) => { e.fecha = masDias(-83); }); delete props._vigia; es(/En una semana vencen/.test(V(12)), 'a los 83 días avisa que vence');
sinCorreo = true; nube.ev.forEach((e) => { e.fecha = hoy; }); for (const k in props) delete props[k]; sumar('VIG-ROLLO1', 2, hoy); V(23); es(enDrive('VIG-ROLLO1') === 8, 'si no puede mandar mails, igual copia', enDrive('VIG-ROLLO1')); sinCorreo = false;
props._uso = JSON.stringify({ dia: hoy, ms: 71 * 60000 }); sumar('VIG-ROLLO1', 2, hoy); V(23); es(enDrive('VIG-ROLLO1') === 8 && disparadores.some((t) => t.getHandlerFunction() === 'latido'), 'no se gasta copiando los minutos que hacen falta para avisar');
nube.ev.length = 0; nube.disparos.length = 0;
/* una enorme y poco tiempo: reparte, encadena vueltas hasta terminar, sin juntar disparadores */
sumar('QUI-DRIVE2', 60, hoy); sumar('QUI-DRIVE3', 9, hoy);
let reloj = Date.now(); ctx.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [reloj])); } static now() { return reloj += 1000; } }; correr('TOPE_MS=12000; empezar()');
const g = () => enDrive('QUI-DRIVE2'), de = (n) => disparadores.filter((t) => t.getHandlerFunction() === n).length;
es(g() > 0 && g() < 60 && enDrive('QUI-DRIVE3') > 0 && de('seguir') === 1, 'si no alcanza el tiempo, lo reparte y encadena otra vuelta al minuto', `${g()} ${enDrive('QUI-DRIVE3')} ${de('seguir')}`);
let v = 0; while (de('seguir') && v++ < 30) correr('seguir()');
es(g() === 60 && enDrive('QUI-DRIVE3') === 9 && v > 0 && de('seguir') === 0 && de('copiar') === 1, 'hasta copiarlas todas, y ahí vuelve a mirar cada tanto', `${g()} en ${v}, ${disparadores.length} disparadores`);
es(fotosJuntas <= 8, 'nunca más de ocho fotos a la vez', fotosJuntas);
console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
