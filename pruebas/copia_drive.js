/* La copia de las fotos en Drive (apps-script/copia-fotos.gs.txt), SIN Google:
   una fiesta de 240 fotos en el rollo, el muro, fotos que faltan en el álbum y
   están en el respaldo, y una que todavía está en el teléfono. */
const fs = require('fs'), path = require('path'), vm = require('vm');
let fallas = 0; const es = (c, m, d = '') => { if (!c) fallas++; console.log(`  ${c ? '✓' : '✗'} ${m}${c || d === '' ? '' : ' → ' + d}`); };
const fuente = fs.readFileSync(path.join(__dirname, '../apps-script/copia-fotos.gs.txt'), 'utf8');
es(/var FIESTAS = \['PEGAR-CODIGO'\]/.test(fuente) && /var LLAVE   = 'PEGAR-LLAVE'/.test(fuente), 'en el repo no hay ninguna llave ni código');

const COD = 'QUI-DRIVE1', hoy = new Date().toISOString().slice(0, 10);
const nube = { ev: [{ codigo: COD, nombre: 'Los 15', fecha: hoy }], rollos: [], disparos: [], items: [], arch: new Map(), caida: false };
for (let i = 0; i < 24; i++) nube.rollos.push({ token: 't' + i, nombre: 'Inv/' + i });
for (let i = 0; i < 1240; i++) { const ruta = `${COD}/t${i % 24}/foto${i}.jpg`; nube.disparos.push({ id: 'd' + i, ruta, token: 't' + i % 24, ts: 1e12 + i });
  if (i === 7) nube.arch.set('ce-respaldo/' + ruta, 'x'); else if (i !== 9) nube.arch.set('ce-rollos/' + ruta, 'x'); }
nube.items.push({ id: 'v1', kind: 'video', url: `https://x/storage/v1/object/public/ce-medios/${COD}/v1.mp4`, autor: 'Ana', texto: '', ts: 1e12 }, { id: 'm1', kind: 'mensaje', url: '', autor: 'Tía', texto: 'Felices 15', ts: 1e12 });
nube.arch.set(`ce-medios/${COD}/v1.mp4`, 'v');
nube.arch.set(`ce-respaldo/${COD}/v1.json`, '{}');
nube.arch.set(`ce-respaldo/${COD}/perdida.json`, JSON.stringify({ id: 'perdida', autor: 'Leo', texto: 'hola', ts: 1e12, ext: 'jpg' })); nube.arch.set(`ce-respaldo/${COD}/perdida.jpg`, 'p');

const resp = (c, t) => ({ getResponseCode: () => c, getContentText: () => t, getBlob: () => { const b = { n: '', getBytes: () => [...t], setName(n) { b.n = n; return b; }, getDataAsString: () => t }; return b; } });
let pedidos = 0, enJuego = 0;
function atender(url, op) {
  pedidos++;
  if (nube.caida) throw new Error('sin red');
  if (op.headers.apikey !== 'eyJprueba') return resp(401, '{}');
  const u = new URL(url), q = u.searchParams, corta = (l) => resp(200, JSON.stringify(l.slice(+(q.get('offset') || 0), +(q.get('offset') || 0) + 1000)));
  if (u.pathname.endsWith('/ce_eventos')) return resp(200, JSON.stringify(nube.ev.filter((e) => 'eq.' + e.codigo === q.get('codigo'))));
  if (u.pathname.endsWith('/ce_rollos')) return corta(nube.rollos);
  if (u.pathname.endsWith('/ce_disparos')) return corta(nube.disparos);
  if (u.pathname.endsWith('/ce_items')) return corta(nube.items);
  if (u.pathname.endsWith('/_drive.json')) { nube.aviso = JSON.parse(op.payload); if (nube.avisoRoto) throw new Error('x'); return resp(200, '{}'); }
  if (u.pathname.includes('/list/ce-respaldo')) { const b = JSON.parse(op.payload), p = 'ce-respaldo/' + b.prefix;
    return resp(200, JSON.stringify([...new Set([...nube.arch.keys()].filter((k) => k.startsWith(p)).map((k) => k.slice(p.length).split('/')[0]))].sort().map((name) => ({ name })).slice(b.offset, b.offset + 1000))); }
  const k = decodeURIComponent(u.pathname.split('/authenticated/')[1]);
  return nube.arch.has(k) ? resp(200, nube.arch.get(k)) : resp(400, '{}');
}
const it = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
function carpeta(nombre) { const c = { nombre, sub: [], arch: [], getFoldersByName: (n) => it(c.sub.filter((x) => x.nombre === n)), searchFolders: (q) => it(c.sub.filter((x) => x.nombre.includes(/'(.+)'/.exec(q)[1]))),
  createFolder: (n) => { const x = carpeta(n); c.sub.push(x); return x; }, getFilesByName: (n) => it(c.arch.filter((x) => x.n === n)),
  createFile: (a, t) => { const f = typeof a === 'string' ? { n: a, t } : { n: a.n, t: a.getDataAsString() }; f.getBlob = () => ({ getDataAsString: () => f.t }); f.setContent = (z) => { f.t = z; }; c.arch.push(f); return f; } }; return c; }
const drive = carpeta('raíz'); let disparadores = [];
const ctx = vm.createContext({ console, JSON, Date, DriveApp: drive,
  UrlFetchApp: { fetch: atender, fetchAll: (l) => { enJuego = Math.max(enJuego, l.length); return l.map((p) => atender(p.url, p)); } },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  Utilities: { formatDate: (d) => d.toISOString().slice(0, 19).replace('T', ' ').replace(/:/g, '.') },
  ScriptApp: { getProjectTriggers: () => disparadores.slice(), deleteTrigger: (t) => { disparadores = disparadores.filter((x) => x !== t); },
    newTrigger: (f) => ({ timeBased: () => ({ after: () => ({ create: () => disparadores.push({ getHandlerFunction: () => f }) }), everyMinutes: () => ({ create: () => disparadores.push({ getHandlerFunction: () => f }) }) }) }) } });
const correr = (js) => vm.runInContext(js, ctx);
correr(fuente);
let e1 = ''; try { correr('empezar()'); } catch (e) { e1 = e.message; } es(/código/.test(e1), 'sin completar, lo dice y no arranca', e1);
correr(`FIESTAS=['${COD}']; LLAVE='eyJprueba'; empezar()`);
const f = drive.sub[0].sub[0], sub = (n) => f.sub.find((x) => x.nombre === n) || { arch: [] }, txt = (n) => (f.arch.find((x) => x.n === n) || {}).t || '';
es(sub('Rollo').arch.length === 1239, 'copia las 1240 menos la que nunca llegó, aunque la base entregue de a mil', sub('Rollo').arch.length);
es(sub('Rollo').arch.some((x) => /foto7|foto7/.test(x.n) || /foto7\.jpg$/.test(x.n)), 'la que falta en el álbum la saca del respaldo');
es(/Rollo: 1239 copiadas de 1240 {2}← {2}FALTAN 1/.test(txt('RESUMEN.txt')), 'el resumen dice cuántas y cuál falta', txt('RESUMEN.txt').slice(0, 120));
es(sub('Muro').arch.some((x) => /mp4$/.test(x.n)) && sub('Muro').arch.some((x) => /NO ESTA EN EL MURO/.test(x.n)), 'del muro, el video y la que se perdió en el camino', sub('Muro').arch.map((x) => x.n).join());
es(nube.aviso && nube.aviso.van === 1241 && nube.aviso.son === 1242, 'y al panel le cuenta cuántas van', JSON.stringify(nube.aviso)); nube.avisoRoto = true;
es(/Felices 15/.test(txt('Mensajes del muro.txt')), 'y los mensajes escritos');
es(sub('Rollo').arch.every((x) => !x.n.includes('/')), 'un nombre raro no rompe el archivo');
es(disparadores.length === 1, 'queda andando sola');
const antes = sub('Rollo').arch.length; pedidos = 0; correr('copiar()');
es(sub('Rollo').arch.length === antes && sub('Muro').arch.length === 2, 'la vuelta siguiente no duplica nada', sub('Muro').arch.length); es(pedidos < 15, 'y casi no gasta pedidos', pedidos);
nube.arch.set('ce-rollos/' + nube.disparos[9].ruta, 'x'); correr('copiar()');
es(sub('Rollo').arch.length === 1240 && !/FALTAN/.test(txt('RESUMEN.txt')), 'cuando llega la que faltaba, la copia');
nube.caida = true; let e2 = ''; try { correr('copiar()'); } catch (e) { e2 = e.message; } nube.caida = false;
es(/sin red/.test(e2) && disparadores.length === 1, 'si se cae la red avisa y sigue probando');
nube.ev[0].nombre = 'Otro nombre'; correr('copiar()'); es(drive.sub[0].sub.length === 1, 'cambiar el título no abre otra carpeta');
nube.ev[0].fecha = '2020-01-01'; correr('copiar()'); es(disparadores.length === 0, 'días después de la fiesta se apaga sola');
/* muchas fotos y poco tiempo: encadena vueltas hasta terminar, sin juntar disparadores */
nube.ev.push({ codigo: 'QUI-DRIVE2', nombre: 'Larga', fecha: hoy }); for (let i = 0; i < 60; i++) { const ruta = `QUI-DRIVE2/t0/z${i}.jpg`; nube.disparos.push({ id: 'z' + i, ruta, token: 't0', ts: 2e12 + i }); nube.arch.set('ce-rollos/' + ruta, 'x'); }
nube.disparos.splice(0, 1240);
let reloj = 0; ctx.Date = class extends Date { static now() { return reloj += 1000; } }; correr("TOPE_MS=3500; FIESTAS=['QUI-DRIVE2']; empezar()");
const g = () => (drive.sub[0].sub.find((x) => /DRIVE2/.test(x.nombre)).sub.find((x) => x.nombre === 'Rollo') || { arch: [] }).arch.length, de = (n) => disparadores.filter((t) => t.getHandlerFunction() === n).length;
es(g() > 0 && g() < 60 && de('seguir') === 1, 'si no le alcanza el tiempo, encadena otra vuelta al minuto', `${g()} ${de('seguir')}`);
let v = 0; while (de('seguir') && v++ < 30) correr('seguir()');
es(g() === 60 && v > 1 && de('seguir') === 0 && de('copiar') === 1, 'hasta copiarlas todas, y ahí vuelve a mirar cada tanto', `${g()} en ${v}, ${disparadores.length} disparadores`);
es(enJuego <= 8, 'nunca más de ocho a la vez');
console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
