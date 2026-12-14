#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════════
   RESPALDO DE LAS FOTOS DE UNA FIESTA   (14/12/2026)

   Baja a la compu TODAS las fotos, videos y saludos de una fiesta, del
   muro o del rollo, y deja un manifiesto que dice qué se bajó y qué no.
   Es la copia que no depende de Supabase: el plan Pro guarda copias de
   la base (los datos) pero NO de los archivos del depósito.

   Cuándo correrlo:
     · el día de la fiesta, a la madrugada, cuando terminan de subir
     · de nuevo antes de la limpieza de los 90 días
     · cuando el cliente cierre el muro / revele el rollo

   Uso (hace falta Node 18 o más; no instala nada):

       node respaldo/bajar-fotos.js muro  QUI-AB12CD  la-clave-del-evento  [carpeta]
       node respaldo/bajar-fotos.js rollo QUI-AB12CD  la-clave-del-evento  [carpeta]

   Se puede correr las veces que haga falta: lo que ya está bajado no se
   baja de nuevo, y lo que falló la vez anterior se vuelve a intentar.
   Las fotos del rollo se pueden bajar recién cuando el rollo está
   revelado (es la regla del depósito: antes ni se puede firmar el link).
   La clave del evento NO se guarda en ningún lado.
   ══════════════════════════════════════════════════════════════════ */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const [,, APP, CODIGO, CLAVE, SALIDA_ARG] = process.argv;
if (!['muro', 'rollo'].includes(APP) || !CODIGO || !CLAVE) {
  console.error('Uso: node respaldo/bajar-fotos.js <muro|rollo> <CODIGO> <CLAVE> [carpeta]');
  process.exit(2);
}

/* La dirección y la clave PÚBLICA de la nube están escritas en la propia
   página: se leen de ahí para no tener una segunda copia que se
   desactualice. (Se pueden pisar con CE_URL y CE_ANON, para las pruebas.) */
const html = fs.readFileSync(path.join(__dirname, '..', APP + '.html'), 'utf8');
const URL_NUBE = process.env.CE_URL || (html.match(/url:\s*'(https:\/\/[a-z0-9]+\.supabase\.co)'/) || [])[1];
const ANON = process.env.CE_ANON || (html.match(/clave:\s*'(eyJ[\w.-]+)'/) || [])[1];
if (!URL_NUBE || !ANON) { console.error('No encontré la dirección de la nube en ' + APP + '.html'); process.exit(2); }

const SALIDA = path.resolve(SALIDA_ARG || path.join('respaldo-fotos', CODIGO));
fs.mkdirSync(SALIDA, { recursive: true });

const dormir = ms => new Promise(r => setTimeout(r, ms));
const cab = (extra) => Object.assign({
  apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json', 'x-clave': CLAVE
}, extra || {});

async function pedirJSON(ruta, opciones) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(URL_NUBE + ruta, opciones);
      const t = await r.text();
      if (!r.ok) {
        const e = new Error(`HTTP ${r.status} ${t.slice(0, 200)}`); e.estado = r.status;
        if (r.status >= 400 && r.status < 500 && r.status !== 429) throw e;   // una negativa no cambia
        throw e;
      }
      return t ? JSON.parse(t) : null;
    } catch (e) {
      if (i === 3 || (e.estado >= 400 && e.estado < 500 && e.estado !== 429)) throw e;
      await dormir(1000 * (i + 1));
    }
  }
}

async function bajarArchivo(url, destino) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      if (!buf.length) throw new Error('llegó vacío');
      const tmp = destino + '.parte';
      fs.writeFileSync(tmp, buf); fs.renameSync(tmp, destino);
      return { bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
    } catch (e) {
      if (i === 3) throw e;
      await dormir(1000 * (i + 1));
    }
  }
}

const limpio = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'x';
const extDe = (u) => ((String(u).split('?')[0].match(/\.([A-Za-z0-9]{2,5})$/) || [])[1] || 'jpg').toLowerCase();

/* de a pocos a la vez: no hace falta apurar y no hay que pegarle fuerte a la nube */
async function conCupo(lista, n, fn) {
  let i = 0; const res = new Array(lista.length);
  await Promise.all(Array.from({ length: n }, async () => {
    for (;;) { const k = i++; if (k >= lista.length) return; res[k] = await fn(lista[k], k); }
  }));
  return res;
}

async function listaDelMuro() {
  const filas = [];
  for (let desde = 0; ; desde += 500) {
    const t = await pedirJSON(
      `/rest/v1/ce_items?codigo=eq.${encodeURIComponent(CODIGO)}&select=*&order=ts.asc,id.asc&offset=${desde}&limit=500`,
      { headers: cab() });
    if (!Array.isArray(t) || !t.length) break;
    filas.push(...t);
    if (t.length < 500) break;
  }
  return filas.map(f => ({
    id: f.id, tipo: f.kind, autor: f.autor || '', texto: f.texto || '', ts: f.ts, estado: f.estado,
    url: f.url || '', ext: f.url ? extDe(f.url) : ''
  }));
}

async function listaDelRollo() {
  const filas = [];
  for (let desde = 0; ; desde += 500) {
    const t = await pedirJSON('/rest/v1/rpc/ce_album_pagina', {
      method: 'POST', headers: cab(), body: JSON.stringify({ p_codigo: CODIGO, p_desde: desde, p_cuanto: 500 }) });
    if (!Array.isArray(t) || !t.length) break;
    filas.push(...t);
    if (t.length < 500) break;
  }
  // firmar de a 100
  const firmadas = {};
  for (let i = 0; i < filas.length; i += 100) {
    const tanda = filas.slice(i, i + 100).map(f => f.ruta);
    const r = await pedirJSON('/storage/v1/object/sign/ce-rollos', {
      method: 'POST', headers: cab(), body: JSON.stringify({ expiresIn: 3600, paths: tanda }) });
    (r || []).forEach(x => { if (x && x.signedURL && x.path) firmadas[x.path] = URL_NUBE + '/storage/v1' + x.signedURL; });
  }
  return filas.map(f => ({
    id: f.id, tipo: 'foto', autor: f.nombre || '', texto: '', ts: f.ts, estado: 'aprobado', filtro: f.filtro,
    ruta: f.ruta, url: firmadas[f.ruta] || '', ext: 'jpg'
  }));
}

(async () => {
  console.log(`Respaldo de ${CODIGO} (${APP}) → ${SALIDA}`);
  const lista = APP === 'muro' ? await listaDelMuro() : await listaDelRollo();
  console.log(`La nube tiene ${lista.length} recuerdo(s).`);

  const manifiestoPath = path.join(SALIDA, 'manifiesto.json');
  let previo = {};
  try { previo = JSON.parse(fs.readFileSync(manifiestoPath, 'utf8')).archivos || {}; } catch (_) {}

  const carpeta = path.join(SALIDA, 'archivos');
  fs.mkdirSync(carpeta, { recursive: true });
  let nuevos = 0, yaEstaban = 0, sinArchivo = 0; const fallaron = [];
  const archivos = {};

  await conCupo(lista, 4, async (it, k) => {
    if (!it.url) { if (it.tipo !== 'mensaje') sinArchivo++; return; }
    const nombre = `${String(k + 1).padStart(4, '0')}-${limpio(it.autor)}-${limpio(it.id).slice(-8)}.${it.ext}`;
    const destino = path.join(carpeta, nombre);
    const antes = previo[it.id];
    if (antes && fs.existsSync(path.join(carpeta, antes.archivo)) &&
        fs.statSync(path.join(carpeta, antes.archivo)).size === antes.bytes) {
      archivos[it.id] = antes; yaEstaban++; return;
    }
    try {
      const r = await bajarArchivo(it.url, destino);
      archivos[it.id] = { archivo: nombre, bytes: r.bytes, sha256: r.sha256 }; nuevos++;
    } catch (e) { fallaron.push({ id: it.id, motivo: String(e.message || e) }); }
  });

  /* los saludos escritos también son recuerdos: van en una planilla */
  const csv = ['numero,quien,tipo,texto,estado,fecha'].concat(lista.map((it, k) =>
    [k + 1, it.autor, it.tipo, it.texto, it.estado, it.ts ? new Date(Number(it.ts)).toISOString() : '']
      .map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','))).join('\n');
  fs.writeFileSync(path.join(SALIDA, 'recuerdos.csv'), '﻿' + csv);
  fs.writeFileSync(manifiestoPath, JSON.stringify({
    codigo: CODIGO, app: APP, hecho: new Date().toISOString(),
    en_la_nube: lista.length, bajados_ahora: nuevos, ya_estaban: yaEstaban,
    sin_archivo: sinArchivo, fallaron, archivos
  }, null, 2));

  console.log(`Bajados ahora: ${nuevos} · ya estaban: ${yaEstaban} · sin archivo: ${sinArchivo} · fallaron: ${fallaron.length}`);
  if (APP === 'rollo' && !lista.length)
    console.log('No hay fotos para bajar. Si ya hubo fiesta, ¿el rollo está revelado y la clave es la del evento?');
  if (fallaron.length) { console.log('Volvé a correr el mismo comando para reintentar las que fallaron.'); process.exit(1); }
  console.log('Listo. La copia está en ' + SALIDA);
})().catch(e => { console.error('No se pudo hacer el respaldo: ' + (e.message || e)); process.exit(1); });
