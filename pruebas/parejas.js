/* Todas las fotos iguales: la misma escena sacada con cinco teléfonos (8, 12 y
   48 megas, parada, apaisada, la foto más pesada posible) tiene que salir del
   mismo tamaño y con un peso parecido, en el muro y en el rollo. */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
const trozo = (f, desde, hasta) => { const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), i = s.indexOf(desde), j = s.indexOf(hasta, i); if (i < 0 || j < 0) throw new Error('no encuentro ' + desde); return s.slice(i, j); };
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), p = await br.newPage(); await p.goto('about:blank');
  await p.addScriptTag({ content: trozo('muro.html', 'const PESO_FOTO', '/* ── miniaturas ──') + ';window.comprimirBlob=comprimirBlob;window.pareja=pareja;' });
  const r = await p.evaluate(async () => {
    const saca = async (w, h, ruido) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#123'); g.addColorStop(1, '#fc9'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647; const paso = Math.max(w, h) / (ruido ? 700 : 90); for (let y = 0; y < h; y += paso) for (let k = 0; k < w; k += paso) { x.fillStyle = `rgba(${az() * 255 | 0},${az() * 255 | 0},${az() * 255 | 0},${ruido ? 0.9 : 0.35})`; x.fillRect(k, y, paso, paso); }
      const f = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.95)), b = await window.comprimirBlob(f), i = await createImageBitmap(b); return { entro: Math.round(f.size / 1024), kb: Math.round(b.size / 1024), w: i.width, h: i.height, t: b.type }; };
    return { iphone: await saca(4032, 3024), samsung: await saca(3000, 4000), motorola: await saca(3264, 2448), cuarenta: await saca(8064, 6048), pista: await saca(4032, 3024, 1) };
  });
  console.log('  ', JSON.stringify(r)); const l = Object.values(r);
  af(l.every((x) => Math.max(x.w, x.h) === 1600 && Math.min(x.w, x.h) === 1200 && x.t === 'image/jpeg'), 'del teléfono que sea, salen de 1600 × 1200'); af(l.every((x) => x.kb <= 480), 'ninguna pasa el tope, ni la pista llena de luces', l.map((x) => x.kb).join());
  const iguales = [r.iphone, r.samsung, r.motorola, r.cuarenta].map((x) => x.kb); af(Math.max(...iguales) / Math.min(...iguales) < 1.35, 'la misma escena pesa casi lo mismo en todos', iguales.join());
  af(trozo('muro.html', 'const PESO_FOTO', '/* Achica') === trozo('rollo.html', 'const PESO_FOTO', '/* Lo que se achica'), 'las dos apps usan la misma medida');
  /* la cámara del rollo, con un teléfono 4:3 y otro 16:9 */
  for (const [w, h] of [[1920, 1440], [1920, 1080], [1080, 1920], [1280, 720]]) { const m = await p.evaluate(([src, vw0, vh0]) => { const video = { videoWidth: vw0, videoHeight: vh0 }, canvas = {}; const medidas = (c, a, b) => { const e = Math.min(1, 1600 / Math.max(a, b)); c.width = Math.round(a * e); c.height = Math.round(b * e); }; return new Function('video', 'canvas', 'medidas', src + ';return [canvas.width,canvas.height,vx,vy]')(video, canvas, medidas); }, [trozo('rollo.html', 'let vw=video.videoWidth', "const ctx=canvas"), w, h]);
    af(Math.abs(Math.max(m[0], m[1]) / Math.min(m[0], m[1]) - 4 / 3) < 0.01 && m[2] >= 0 && m[3] >= 0, `cámara de ${w}×${h}: sale en 4:3`, m.join()); }
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
