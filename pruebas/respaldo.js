/* ══════════════════════════════════════════════════════════════════
   EL RESPALDO DE LAS FOTOS (respaldo/bajar-fotos.js)

   Contra una nube de mentira, mide que la copia sirve de verdad:
     · baja todo lo del muro y todo lo del rollo, paginando
     · un archivo que falla no tira abajo el resto y el código de salida
       lo dice; al volver a correr se baja solo lo que faltaba
     · lo que ya está bajado no se baja de nuevo
     · el manifiesto dice la verdad y los saludos escritos van en la planilla
     · la clave viaja como x-clave y no queda escrita en la copia
   No usa navegador ni red de verdad.
   ══════════════════════════════════════════════════════════════════ */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const fallas = [];
const mal = m => { fallas.push(m); console.log('  ✗ ' + m); };
const bien = m => console.log('  ✓ ' + m);
const titulo = t => console.log('\n─── ' + t + ' ───');

const FOTO = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U', 'base64');
const N_MURO = 620;                 // más de una página de 500
const CLAVE = 'clave-secreta-de-prueba';
let claveVista = [], rompe = new Set(), bajadas = {};

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let cuerpo = '';
  req.on('data', d => cuerpo += d);
  req.on('end', () => {
    const json = (o, st = 200) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.headers['x-clave']) claveVista.push(req.headers['x-clave']);
    const base = 'http://127.0.0.1:' + srv.address().port;
    if (u.pathname === '/rest/v1/ce_items') {
      const off = +u.searchParams.get('offset') || 0, lim = +u.searchParams.get('limit') || 1000;
      const filas = [];
      for (let i = off; i < Math.min(N_MURO, off + lim); i++) {
        filas.push(i % 10 === 0
          ? { id: 'm' + i, codigo: 'QUI-T', kind: 'mensaje', autor: 'Tía "Nélida"', texto: 'Que sean felices, con "comillas"', ts: 1000 + i, estado: 'aprobado', url: null }
          : { id: 'm' + i, codigo: 'QUI-T', kind: 'foto', autor: 'Invitado ' + i, texto: '', ts: 1000 + i, estado: 'aprobado',
              url: `${base}/storage/v1/object/public/ce-medios/QUI-T/m${i}.jpg` });
      }
      return json(filas);
    }
    if (u.pathname === '/rest/v1/rpc/ce_album_pagina') {
      const a = JSON.parse(cuerpo || '{}');
      const filas = [];
      for (let i = a.p_desde; i < Math.min(130, a.p_desde + a.p_cuanto); i++)
        filas.push({ id: 'd' + i, ruta: `QUI-T/tok/f${i}.jpg`, filtro: 'natural', ts: 2000 + i, nombre: 'Ana' });
      return json(filas);
    }
    if (u.pathname === '/storage/v1/object/sign/ce-rollos') {
      const a = JSON.parse(cuerpo || '{}');
      return json(a.paths.map(p => ({ path: p, signedURL: `/object/sign/ce-rollos/${p}?token=1` })));
    }
    if (u.pathname.startsWith('/storage/v1/object/public/') || u.pathname.startsWith('/storage/v1/object/sign/')) {
      bajadas[u.pathname] = (bajadas[u.pathname] || 0) + 1;
      if ([...rompe].some(x => u.pathname.includes(x))) { res.writeHead(500); return res.end('boom'); }
      res.writeHead(200, { 'content-type': 'image/jpeg' }); return res.end(Buffer.concat([FOTO, Buffer.from(u.pathname)]));
    }
    res.writeHead(404); res.end('no');
  });
});

const correr = (app, salida, args) => new Promise(ok => {
  const h = spawn('node', [path.join(__dirname, '..', 'respaldo', 'bajar-fotos.js'), ...(args || [app, 'QUI-T', CLAVE, salida])],
    { env: { ...process.env, CE_URL: 'http://127.0.0.1:' + srv.address().port, CE_ANON: 'eyJanon.anon.anon' } });
  let out = '', err = '';
  h.stdout.on('data', d => out += d); h.stderr.on('data', d => err += d);
  h.on('close', st => ok({ status: st, stdout: out, stderr: err }));
});
const contar = d => fs.existsSync(d) ? fs.readdirSync(d).filter(x => !x.endsWith('.parte')).length : 0;

srv.listen(0, '127.0.0.1', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'respaldo-'));
  const fotosMuro = [...Array(N_MURO).keys()].filter(i => i % 10 !== 0).length;

  titulo('el muro: baja todo, paginando');
  const m1 = path.join(tmp, 'muro');
  let r = await correr('muro', m1);
  if (r.status !== 0) mal('salió con error: ' + (r.stderr || r.stdout).slice(0, 200));
  else bien('terminó sin error');
  const man = JSON.parse(fs.readFileSync(path.join(m1, 'manifiesto.json'), 'utf8'));
  if (man.en_la_nube !== N_MURO) mal(`vio ${man.en_la_nube} de ${N_MURO} (no pasó de la primera página)`); else bien(`vio los ${N_MURO} recuerdos (dos páginas)`);
  if (contar(path.join(m1, 'archivos')) !== fotosMuro) mal(`bajó ${contar(path.join(m1, 'archivos'))} archivos y había ${fotosMuro}`); else bien(`bajó las ${fotosMuro} fotos`);
  const csv = fs.readFileSync(path.join(m1, 'recuerdos.csv'), 'utf8');
  if (!csv.includes('Que sean felices, con ""comillas""')) mal('los saludos escritos no están en la planilla (o con comillas mal escapadas)'); else bien('los saludos escritos están en la planilla, con las comillas bien');
  if (claveVista.length && claveVista.every(c => c === CLAVE)) bien('la clave viajó como x-clave'); else mal('la clave no viajó como se esperaba');
  const todoTexto = fs.readdirSync(m1).map(f => f.endsWith('.json') || f.endsWith('.csv') ? fs.readFileSync(path.join(m1, f), 'utf8') : '').join('');
  if (todoTexto.includes(CLAVE)) mal('¡la clave quedó escrita en la copia!'); else bien('la clave no queda escrita en la copia');

  titulo('el muro: un archivo falla, el resto sigue');
  const m2 = path.join(tmp, 'muro2'); rompe = new Set(['/m11.jpg', '/m13.jpg']); bajadas = {};
  r = await correr('muro', m2);
  const man2 = JSON.parse(fs.readFileSync(path.join(m2, 'manifiesto.json'), 'utf8'));
  if (r.status !== 1) mal('con archivos que fallan tendría que salir con 1 y salió con ' + r.status); else bien('sale con error para que no pase desapercibido');
  if (man2.fallaron.length !== 2) mal(`anotó ${man2.fallaron.length} fallas y eran 2`); else bien('anota cuáles fallaron');
  if (contar(path.join(m2, 'archivos')) !== fotosMuro - 2) mal('no bajó el resto'); else bien('el resto sí se bajó');
  rompe = new Set(); bajadas = {};
  r = await correr('muro', m2);
  const reintentadas = Object.keys(bajadas).length;
  if (r.status !== 0) mal('el segundo intento tendría que andar: ' + (r.stderr || r.stdout).slice(0, 150)); else bien('al volver a correr se completa');
  if (reintentadas !== 2) mal(`volvió a bajar ${reintentadas} archivos y faltaban 2`); else bien('y baja solo los 2 que faltaban');
  if (contar(path.join(m2, 'archivos')) !== fotosMuro) mal('quedó incompleto'); else bien('la copia queda completa');

  titulo('el rollo: baja las fotos firmadas');
  const r1 = path.join(tmp, 'rollo'); bajadas = {};
  r = await correr('rollo', r1);
  if (r.status !== 0) mal('salió con error: ' + (r.stderr || r.stdout).slice(0, 200)); else bien('terminó sin error');
  if (contar(path.join(r1, 'archivos')) !== 130) mal(`bajó ${contar(path.join(r1, 'archivos'))} de 130`); else bien('bajó las 130 fotos (firmando de a 100)');

  titulo('lo que no tiene que pasar');
  const mal1 = await correr('muro', '', ['muro']);
  if (mal1.status !== 2) mal('sin código ni clave debería frenar con uso, salió ' + mal1.status); else bien('sin código ni clave frena y explica el uso');

  srv.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fallas.length ? `\n✗ ${fallas.length} falla(s)` : '\n✓ Sin fallas');
  process.exit(fallas.length ? 1 : 0);
});
