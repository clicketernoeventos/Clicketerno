/* ══════════════════════════════════════════════════════════════════
   REPONER DESDE EL RESPALDO (respaldo/reponer-fotos.js)

   Contra una nube de mentira con el caso que importa: algunas fotos
   llegaron al respaldo y NO al álbum (el brindis, un corte). Mide que:
     · por defecto solo MIRA: cuenta lo que falta y no toca nada
     · con --hacer repone el muro (archivo + recuerdo con su autor, su
       texto y su hora ORIGINAL) y el rollo (en el camino ya reservado)
     · lo que ya estaba en el álbum no se toca ni se duplica
     · un segundo --hacer no hace nada de más
     · una foto sin lugar reservado en la base no se mete por la ventana
     · la llave maestra viaja en la cabecera y no queda escrita en la salida
   ══════════════════════════════════════════════════════════════════ */
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');

const fallas = [];
const mal = m => { fallas.push(m); console.log('  ✗ ' + m); };
const bien = m => console.log('  ✓ ' + m);
const titulo = t => console.log('\n─── ' + t + ' ───');
const ok = (c, b, m) => c ? bien(b) : mal(m || b);

const SERVICIO = 'eyJservicio.maestra.secreta';
const almacen = { 'ce-respaldo': {}, 'ce-medios': {}, 'ce-rollos': {} };
const items = {};          // id → fila
const reservas = new Set();
let llaves = [], escrituras = 0;

// el muro: 5 recuerdos respaldados; 2 NO llegaron al álbum (una foto y un saludo escrito)
for (const id of ['a1', 'a2', 'a3', 'b1', 'b2']) {
  const esMsg = id === 'b2';
  const ficha = { id, kind: esMsg ? 'mensaje' : 'foto', autor: 'Invitado ' + id, texto: esMsg ? 'Que sean felices' : '', estado: 'aprobado', ts: 1000 + id.charCodeAt(1), ext: esMsg ? '' : 'jpg' };
  almacen['ce-respaldo'][`QUI-R/${id}.json`] = Buffer.from(JSON.stringify(ficha));
  if (!esMsg) almacen['ce-respaldo'][`QUI-R/${id}.jpg`] = Buffer.from('FOTO-' + id);
  if (id.startsWith('a')) { items[id] = { id, codigo: 'QUI-R', kind: 'foto' }; almacen['ce-medios'][`QUI-R/${id}.jpg`] = Buffer.from('FOTO-' + id); }
}
// el rollo: 4 fotos respaldadas; 2 sin llegar al rollo (una de ellas sin reserva en la base)
for (const [p, enRollo, reservada] of [['QUI-R/tok1/1.jpg', true, true], ['QUI-R/tok1/2.jpg', false, true], ['QUI-R/tok2/1.jpg', true, true], ['QUI-R/tok2/9.jpg', false, false]]) {
  almacen['ce-respaldo'][p] = Buffer.from('R-' + p);
  if (enRollo) almacen['ce-rollos'][p] = Buffer.from('R-' + p);
  if (reservada) reservas.add(p);
}

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let cuerpo = ''; req.on('data', d => cuerpo += d);
  req.on('end', () => {
    llaves.push(req.headers.apikey + '|' + req.headers.authorization);
    const json = (o, st = 200) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    const b = () => { try { return JSON.parse(cuerpo || '{}'); } catch (e) { return {}; } };
    let m;
    if (u.pathname === '/storage/v1/object/list/ce-respaldo') {
      const pre = b().prefix, vistos = new Set(), salida = [];
      for (const k of Object.keys(almacen['ce-respaldo'])) {
        if (!k.startsWith(pre)) continue;
        const resto = k.slice(pre.length), [p1, ...otros] = resto.split('/');
        if (otros.length) { if (!vistos.has(p1)) { vistos.add(p1); salida.push({ name: p1, id: null }); } }
        else salida.push({ name: p1, id: 'x-' + p1 });
      }
      return json(salida);
    }
    if ((m = u.pathname.match(/^\/storage\/v1\/object\/authenticated\/([^/]+)\/(.+)$/))) {
      const f = almacen[m[1]] && almacen[m[1]][decodeURIComponent(m[2])];
      if (!f) { res.writeHead(404); return res.end('{"error":"not_found"}'); }
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end(req.method === 'HEAD' ? undefined : f);
    }
    if (u.pathname === '/storage/v1/object/copy') {
      const c = b(); const f = almacen[c.bucketId][c.sourceKey];
      if (!f) return json({ message: 'not found' }, 404);
      if (almacen[c.destinationBucket][c.destinationKey]) return json({ statusCode: '409', message: 'The resource already exists' }, 409);
      escrituras++; almacen[c.destinationBucket][c.destinationKey] = f; return json({ Key: c.destinationKey });
    }
    if (u.pathname === '/rest/v1/ce_items') {
      if (req.method === 'GET') { const id = u.searchParams.get('id').replace('eq.', ''); return json(items[id] ? [{ id }] : []); }
      if (req.method === 'POST') { const f = b(); if (items[f.id]) return json({ code: '23505', message: 'duplicate key' }, 409); escrituras++; items[f.id] = { ...f, ts: 999999 }; res.writeHead(201); return res.end(); }
      if (req.method === 'PATCH') { const id = u.searchParams.get('id').replace('eq.', ''); if (items[id]) items[id].ts = b().ts; res.writeHead(204); return res.end(); }
    }
    if (u.pathname === '/rest/v1/ce_disparos') { const p = decodeURIComponent(u.searchParams.get('ruta').replace('eq.', '')); return json(reservas.has(p) ? [{ id: 'd' }] : []); }
    res.writeHead(404); res.end('no');
  });
});

const correr = (...argv) => new Promise(ok => {
  const h = spawn('node', [path.join(__dirname, '..', 'respaldo', 'reponer-fotos.js'), ...argv],
    { env: { ...process.env, CE_URL: 'http://127.0.0.1:' + srv.address().port, SUPABASE_SERVICE_KEY: SERVICIO } });
  let out = '', err = ''; h.stdout.on('data', d => out += d); h.stderr.on('data', d => err += d);
  h.on('close', st => ok({ status: st, out: out + err }));
});

srv.listen(0, '127.0.0.1', async () => {
  titulo('muro: por defecto solo mira');
  let r = await correr('muro', 'QUI-R');
  ok(r.status === 0 && /Faltaban en el álbum: 2/.test(r.out), 'cuenta los 2 que faltan en el muro', r.out.slice(-300));
  ok(escrituras === 0 && !items.b1 && !items.b2, 'y no toca nada (sin --hacer)');
  ok(/--hacer/.test(r.out), 'avisa cómo reponerlos');

  titulo('muro: con --hacer repone archivo y recuerdo');
  r = await correr('muro', 'QUI-R', '--hacer');
  ok(r.status === 0 && /repuestas ahora: 2/.test(r.out), 'repone los 2', r.out.slice(-300));
  ok(almacen['ce-medios']['QUI-R/b1.jpg'] && almacen['ce-medios']['QUI-R/b1.jpg'].toString() === 'FOTO-b1', 'el archivo está en el muro');
  ok(items.b1 && items.b1.autor === 'Invitado b1' && items.b1.url.endsWith('/ce-medios/QUI-R/b1.jpg'), 'el recuerdo vuelve con su autor y su dirección', JSON.stringify(items.b1));
  ok(items.b1 && items.b1.ts === 1000 + 'b1'.charCodeAt(1), 'y con su hora ORIGINAL (no la de hoy)', 'ts ' + (items.b1 && items.b1.ts));
  ok(items.b2 && items.b2.kind === 'mensaje' && items.b2.texto === 'Que sean felices' && !items.b2.url, 'un saludo escrito también vuelve, sin archivo');
  ok(Object.keys(items).length === 5, 'lo que ya estaba no se duplicó (5 recuerdos en total)');

  titulo('muro: volver a correr no hace nada de más');
  const antes = escrituras; r = await correr('muro', 'QUI-R', '--hacer');
  ok(escrituras === antes && /Faltaban en el álbum: 0/.test(r.out), 'segundo --hacer: nada que reponer', r.out.slice(-200));

  titulo('rollo: repone en el camino ya reservado');
  r = await correr('rollo', 'QUI-R');
  ok(/Faltaban en el álbum: 1/.test(r.out) && /sin reserva/.test(r.out), 'mira: falta 1, y avisa de una sin lugar reservado', r.out.slice(-300));
  ok(!almacen['ce-rollos']['QUI-R/tok1/2.jpg'], 'sin --hacer no toca nada');
  r = await correr('rollo', 'QUI-R', '--hacer');
  ok(almacen['ce-rollos']['QUI-R/tok1/2.jpg'], 'con --hacer la foto vuelve al rollo');
  ok(!almacen['ce-rollos']['QUI-R/tok2/9.jpg'], 'y la que no tenía lugar reservado NO se mete por la ventana');
  ok(r.status === 0, 'termina bien', r.out.slice(-200));

  titulo('la llave maestra');
  ok(llaves.length && llaves.every(l => l === `${SERVICIO}|Bearer ${SERVICIO}`), 'viaja en las cabeceras');
  ok(!r.out.includes(SERVICIO), 'no se imprime en la salida');
  const sin = await new Promise(o => { const h = spawn('node', [path.join(__dirname, '..', 'respaldo', 'reponer-fotos.js'), 'muro', 'QUI-R'], { env: { ...process.env, SUPABASE_SERVICE_KEY: '' } }); let e = ''; h.stderr.on('data', d => e += d); h.on('close', st => o({ st, e })); });
  ok(sin.st === 2, 'sin la llave frena y explica', 'salió con ' + sin.st);

  srv.close();
  console.log(fallas.length ? `\n✗ ${fallas.length} falla(s)` : '\n✓ Sin fallas');
  process.exit(fallas.length ? 1 : 0);
});
