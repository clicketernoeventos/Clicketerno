#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════
   REPONER DESDE EL RESPALDO   (14/12/2026)

   Cada foto cae primero en el depósito privado "ce-respaldo" y después
   en el álbum. Si alguna no llegó al álbum, este script la repone desde
   el respaldo:

     muro  → copia el archivo al muro y vuelve a crear el recuerdo (con
             su autor, su texto y su hora) a partir de la fichita .json
     rollo → copia la foto al rollo, al camino que ya tenía reservado

   Por defecto SOLO MIRA y cuenta lo que falta. Para reponer de verdad
   se agrega --hacer. Se puede correr las veces que haga falta.

   Uso:
       SUPABASE_SERVICE_KEY=eyJ...  node respaldo/reponer-fotos.js muro  QUI-AB12CD
       SUPABASE_SERVICE_KEY=eyJ...  node respaldo/reponer-fotos.js rollo QUI-AB12CD --hacer

   La clave "service_role" está en Supabase → Project Settings → API. Es la
   llave maestra de la base: se escribe en esa línea y NUNCA en un archivo
   ni en el repo (por eso no se pasa como argumento: quedaría en el
   historial de la terminal). Si el muro está cerrado, reabrirlo antes.
   ══════════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const HACER = process.argv.includes('--hacer');
const [APP, CODIGO] = args;
const SERVICIO = process.env.SUPABASE_SERVICE_KEY;
if (!['muro', 'rollo'].includes(APP) || !CODIGO || !SERVICIO) {
  console.error('Uso: SUPABASE_SERVICE_KEY=... node respaldo/reponer-fotos.js <muro|rollo> <CODIGO> [--hacer]');
  process.exit(2);
}
const html = fs.readFileSync(path.join(__dirname, '..', APP + '.html'), 'utf8');
const URL_NUBE = process.env.CE_URL || (html.match(/url:\s*'(https:\/\/[a-z0-9]+\.supabase\.co)'/) || [])[1];
if (!URL_NUBE) { console.error('No encontré la dirección de la nube en ' + APP + '.html'); process.exit(2); }

const cab = (extra) => Object.assign({ apikey: SERVICIO, Authorization: 'Bearer ' + SERVICIO, 'Content-Type': 'application/json' }, extra || {});
async function pedir(ruta, op) {
  const r = await fetch(URL_NUBE + ruta, Object.assign({ headers: cab() }, op || {}));
  const t = await r.text();
  let j = null; try { j = t ? JSON.parse(t) : null; } catch (_) {}
  return { ok: r.ok, estado: r.status, json: j, texto: t };
}
const existe = async (bucket, ruta) => (await pedir(`/storage/v1/object/authenticated/${bucket}/${ruta}`, { method: 'HEAD' })).ok;

async function listar(prefijo) {
  let todo = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await pedir('/storage/v1/object/list/ce-respaldo', { method: 'POST', body: JSON.stringify({ prefix: prefijo, limit: 1000, offset: desde }) });
    if (!r.ok) throw new Error('No pude listar el respaldo: HTTP ' + r.estado + ' ' + r.texto.slice(0, 120));
    todo = todo.concat(r.json || []);
    if (!r.json || r.json.length < 1000) break;
  }
  return todo;
}
const copiar = (origen, destino) => pedir('/storage/v1/object/copy', { method: 'POST',
  body: JSON.stringify({ bucketId: 'ce-respaldo', sourceKey: origen, destinationBucket: destino.bucket, destinationKey: destino.ruta }) });
const yaExistia = r => r.estado === 409 || /already exists|Duplicate/i.test(r.texto);

async function muro() {
  const archivos = (await listar(CODIGO + '/')).filter(x => x.name);
  const fichas = archivos.filter(x => x.name.endsWith('.json'));
  console.log(`El respaldo tiene ${fichas.length} recuerdo(s) de ${CODIGO}.`);
  let faltan = 0, repuestos = 0; const fallaron = [];
  for (const f of fichas) {
    const id = f.name.replace(/\.json$/, '');
    const fila = await pedir(`/rest/v1/ce_items?id=eq.${encodeURIComponent(id)}&select=id`);
    if (fila.ok && Array.isArray(fila.json) && fila.json.length) continue;     // ya está en el muro
    faltan++;
    if (!HACER) { console.log('  falta en el muro: ' + id); continue; }
    try {
      const d = await pedir(`/storage/v1/object/authenticated/ce-respaldo/${CODIGO}/${f.name}`);
      if (!d.ok || !d.json) throw new Error('no pude leer la fichita');
      const fi = d.json; let url = null;
      if (fi.ext) {
        const c = await copiar(`${CODIGO}/${id}.${fi.ext}`, { bucket: 'ce-medios', ruta: `${CODIGO}/${id}.${fi.ext}` });
        if (!c.ok && !yaExistia(c)) throw new Error('no pude copiar el archivo: HTTP ' + c.estado + ' ' + c.texto.slice(0, 100));
        url = `${URL_NUBE}/storage/v1/object/public/ce-medios/${CODIGO}/${id}.${fi.ext}`;
      }
      const ins = await pedir('/rest/v1/ce_items', { method: 'POST', headers: cab({ Prefer: 'return=minimal' }),
        body: JSON.stringify({ id, codigo: CODIGO, kind: fi.kind, url, autor: fi.autor || null, texto: fi.texto || null, estado: fi.estado || 'aprobado', ts: fi.ts }) });
      if (!ins.ok && !/23505|duplicate/i.test(ins.texto)) throw new Error('no pude crear el recuerdo: ' + ins.texto.slice(0, 140));
      // la base le pone la hora de AHORA al insertar: se le devuelve la original
      await pedir(`/rest/v1/ce_items?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: cab({ Prefer: 'return=minimal' }), body: JSON.stringify({ ts: fi.ts }) });
      repuestos++; console.log('  repuesto: ' + id);
    } catch (e) { fallaron.push(id); console.log(`  ✗ ${id}: ${e.message}`); }
  }
  return { faltan, repuestos, fallaron };
}

async function rollo() {
  const nivel1 = await listar(CODIGO + '/');
  const carpetas = nivel1.filter(x => x.name && !x.id).map(x => x.name);
  let fotos = [];
  for (const c of carpetas) fotos = fotos.concat((await listar(`${CODIGO}/${c}/`)).filter(x => x.name && x.id).map(x => `${CODIGO}/${c}/${x.name}`));
  console.log(`El respaldo tiene ${fotos.length} foto(s) de ${CODIGO}.`);
  let faltan = 0, repuestos = 0, sinReserva = 0; const fallaron = [];
  for (const p of fotos) {
    if (await existe('ce-rollos', p)) continue;
    const res = await pedir(`/rest/v1/ce_disparos?ruta=eq.${encodeURIComponent(p)}&select=id`);
    if (!(res.ok && Array.isArray(res.json) && res.json.length)) { sinReserva++; console.log('  sin reserva en la base, no se repone: ' + p); continue; }
    faltan++;
    if (!HACER) { console.log('  falta en el rollo: ' + p); continue; }
    const c = await copiar(p, { bucket: 'ce-rollos', ruta: p });
    if (c.ok || yaExistia(c)) { repuestos++; console.log('  repuesta: ' + p); }
    else { fallaron.push(p); console.log(`  ✗ ${p}: HTTP ${c.estado} ${c.texto.slice(0, 100)}`); }
  }
  if (sinReserva) console.log(`${sinReserva} foto(s) del respaldo no tienen su lugar reservado en la base: no se tocan.`);
  return { faltan, repuestos, fallaron };
}

(async () => {
  console.log(`${HACER ? 'REPONER' : 'MIRAR (no cambia nada)'}: ${APP} ${CODIGO}`);
  const r = APP === 'muro' ? await muro() : await rollo();
  console.log(`Faltaban en el álbum: ${r.faltan} · repuestas ahora: ${r.repuestos} · fallaron: ${r.fallaron.length}`);
  if (!HACER && r.faltan) console.log('Para reponerlas: el mismo comando con --hacer al final.');
  if (r.fallaron.length) process.exit(1);
})().catch(e => { console.error('No se pudo: ' + (e.message || e)); process.exit(1); });
