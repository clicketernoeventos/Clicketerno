/* Graba el ROLLO ETERNO andando de verdad (la demostración /rollo?demo=1),
   para el comercial escena-rollo-comercial.js.

   Dos grabaciones, las dos de la app tal cual:
     a · la cámara del invitado (?demo=1&camara=1): filtros, contador de
         fotos que quedan y el disparo. Chrome no tiene cámara acá, así
         que se le da una falsa (--use-file-for-fake-video-capture) hecha
         con las fotos de demo/: se ve gente en vez del patrón verde.
     b · el álbum revelado (?demo=1): el cuarto oscuro, el álbum y el
         visor de una foto.
   Se le esconde la cinta "Demostración" (en la copia que recibe el
   navegador, no en el repo): en una pieza de venta no puede aparecer.
   Cada cuadro sale del screencast de Chrome pasado a 30 por segundo y los
   toques quedan anotados para que la escena dibuje el dedo.

       BASE=http://127.0.0.1:8099 node video/capturar-rollo.js */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8099';
const OUT = path.join(__dirname, 'img-rollo');
const FPS = 30, DPR = 2, VW = 390, VH = 693;
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

fs.mkdirSync(OUT, {recursive:true});
/* la "cámara": un recorrido por las fotos de la fiesta, vertical */
const Y4M = path.join(OUT, 'camara.y4m');
{
  const fotos = ['04', '03', '07', '01', '06', '09'].map(n => path.join(__dirname, '..', 'demo', n + '.jpg'));
  const args = ['-loglevel', 'error', '-y'];
  fotos.forEach(f => args.push('-loop', '1', '-t', '1.6', '-i', f));
  const fx = fotos.map((_, i) => `[${i}:v]scale=540:720:force_original_aspect_ratio=increase,crop=540:720,setsar=1,fps=15[v${i}]`).join(';');
  const cat = fotos.map((_, i) => `[v${i}]`).join('') + `concat=n=${fotos.length}:v=1:a=0,format=yuv420p[o]`;
  args.push('-filter_complex', fx + ';' + cat, '-map', '[o]', Y4M);
  execFileSync(FFMPEG, args);
}

const OCULTAR = '<style>#cinta-demo{display:none!important}body.en-demo{--cinta:0px!important;padding-top:0!important}body.en-demo .camara,body.en-demo .cuarto,body.en-demo .visorf{top:0!important}</style><script>addEventListener("load",()=>setInterval(()=>document.querySelectorAll("p,span,div").forEach(e=>{if(!e.children.length&&/Es una prueba/.test(e.textContent))e.style.visibility="hidden"}),200))</script>';

async function grabar(nombre, url, guion){
  const b = await chromium.launch({args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + Y4M]});
  const c = await b.newContext({viewport:{width:VW,height:VH}, deviceScaleFactor:DPR, hasTouch:true, isMobile:true, permissions:['camera']});
  const p = await c.newPage();
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  p.on('dialog', d => d.dismiss());
  await p.route(/\/rollo(\.html)?(\?.*)?$/, async r => {
    const res = await r.fetch();
    await r.fulfill({response: res, body: (await res.text()).replace('</head>', OCULTAR + '</head>')});
  });
  await p.goto(BASE + url, {waitUntil:'networkidle'});
  await p.waitForTimeout(1200);
  const cdp = await c.newCDPSession(p);
  const cuadros = [];
  cdp.on('Page.screencastFrame', f => {
    cuadros.push({t: f.metadata.timestamp, data: f.data});
    cdp.send('Page.screencastFrameAck', {sessionId: f.sessionId}).catch(()=>{});
  });
  const toques = [], marcas = {};
  const t0 = Date.now() / 1000;
  const ahora = () => Date.now() / 1000 - t0;
  await cdp.send('Page.startScreencast', {format:'jpeg', quality:92, maxWidth:VW*DPR, maxHeight:VH*DPR, everyNthFrame:1});
  const H = {
    p, espera: ms => p.waitForTimeout(ms), marca: n => { marcas[n] = ahora(); },
    /* el k-ésimo de los que están a la vista (la tira de filtros se corre) */
    async tocarVisible(sel, k){
      const n = await p.locator(sel).count();
      let v = 0;
      for (let i = 0; i < n; i++){
        const r = await p.locator(sel).nth(i).boundingBox();
        if (r && r.x + r.width/2 > 24 && r.x + r.width/2 < VW - 24){ if (v === k) return H.tocar(sel, i); v++; }
      }
      throw new Error('no hay ' + k + ' visible de ' + sel);
    },
    async tocarTexto(txt){
      const r = await p.getByText(txt, {exact:true}).first().boundingBox();
      const x = r.x + r.width/2, y = r.y + r.height/2;
      toques.push({ini: ahora(), fin: ahora() + .25, x: x/VW, y: y/VH});
      await p.touchscreen.tap(x, y);
    },
    async tocar(sel, i = 0){
      const r = await p.locator(sel).nth(i).boundingBox();
      const x = r.x + r.width/2, y = r.y + r.height/2;
      toques.push({ini: ahora(), fin: ahora() + .25, x: x/VW, y: y/VH});
      await p.touchscreen.tap(x, y);
    },
    async ir(y, ms){
      await p.evaluate(async ([y, ms]) => {
        const y0 = scrollY, t0 = performance.now();
        await new Promise(ok => { (function f(t){ const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2;
          scrollTo(0, y0 + (y - y0) * e); k < 1 ? requestAnimationFrame(f) : ok(); })(t0); });
      }, [y, ms]);
    },
  };
  await guion(H);
  const dur = ahora();
  await cdp.send('Page.stopScreencast');
  await b.close();
  if (!cuadros.length) throw new Error('no llegó ningún cuadro (' + nombre + ')');
  const dir = path.join(OUT, nombre);
  fs.rmSync(dir, {recursive:true, force:true}); fs.mkdirSync(dir, {recursive:true});
  const base = cuadros[0].t, total = Math.floor(dur * FPS);
  let j = 0;
  for (let i = 0; i < total; i++){
    const t = base + i / FPS;
    while (j + 1 < cuadros.length && cuadros[j+1].t <= t) j++;
    fs.writeFileSync(path.join(dir, String(i).padStart(4,'0') + '.jpg'), Buffer.from(cuadros[j].data, 'base64'));
  }
  const corr = base - t0;
  console.log(`  ${nombre}: ${cuadros.length} cuadros → ${total} a ${FPS} fps (${dur.toFixed(1)} s)`);
  if (errores.length) console.log('  ERRORES JS (' + nombre + '): ' + errores.join(' | '));
  return {cuadros: total, dur: total / FPS,
    toques: toques.map(x => ({...x, ini: x.ini - corr, fin: x.fin - corr})),
    marcas: Object.fromEntries(Object.entries(marcas).map(([k, v]) => [k, +(v - corr).toFixed(3)]))};
}

(async () => {
  const info = {};
  /* a · la cámara */
  info.a = await grabar('a', '/rollo?demo=1&camara=1', async h => {
    h.marca('camara'); await h.espera(1500);
    h.marca('filtros');
    await h.tocarVisible('.filtro-op', 3); await h.espera(1500);
    h.marca('disparo');
    await h.tocar('#disparo'); await h.espera(1300);
    await h.tocar('#disparo'); await h.espera(1300);
    await h.tocar('#disparo'); await h.espera(1500);
    h.marca('fin');
  });
  /* b · el álbum revelado */
  info.b = await grabar('b', '/rollo?demo=1', async h => {
    h.marca('album'); await h.espera(1600);
    await h.tocar('#verRevelado'); h.marca('cuarto');
    await h.espera(12500);
    h.marca('revelado'); await h.espera(2200);
    await h.tocarTexto('Álbum completo'); h.marca('completo'); await h.espera(1800);
    await h.ir(360, 1500); await h.espera(1100);
    await h.ir(0, 800); await h.espera(600);
    await h.tocarTexto('Tus fotos'); await h.espera(1400);
    h.marca('fin');
  });
  fs.writeFileSync(path.join(OUT, 'toques.js'), 'window.__TOQUES=' + JSON.stringify(info) + ';');
  console.log('  marcas a:', JSON.stringify(info.a.marcas), '\n  marcas b:', JSON.stringify(info.b.marcas));
})().catch(e => { console.log('SE CORTÓ: ' + e.message); process.exit(1); });
