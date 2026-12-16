/* Graba el PANEL DE LA FIESTA andando de verdad, para el video que
   explica cómo se usa (escena-panel.js).

   Es la plantilla del panel tal cual, con los datos inventados de
   /panelmodelo (su servidor de mentira vive en la pestaña: nada se
   guarda ni se manda). Antes de abrirla se le cambian tres cosas, en
   la copia que recibe el navegador y no en el repo:
     · el nombre sin "(MODELO)" y sin la cinta de datos inventados,
       que en una pieza para clientes no puede aparecer;
     · lo que trae TODA invitación nueva: sin Puerta, Muro, Rollo ni
       Música, que son aparte;
     · sin la entrada automática: se ve escribir la clave.
   Si panelmodelo cambia y alguno de esos textos no está, corta: así no
   sale un video con la cinta de MODELO sin que nadie se entere.

   Mismo método que capturar-estado.js: el screencast de Chrome, pasado
   a 30 cuadros por segundo parejos, y los toques anotados (toques.js)
   para que la escena dibuje el dedo.

       BASE=http://127.0.0.1:8099 node video/capturar-panel.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8099';
const OUT = path.join(__dirname, 'img-panel');
const FPS = 30, DPR = 2, VW = 390, VH = 693;   // 9:16 → 780x1386

function cambiar(html){
  const pares = [
    ['nombreEvento: "Los 18 de Violeta (MODELO)"', 'nombreEvento: "Los 18 de Violeta"'],
    ['puerta: true,', 'puerta: false,'],
    ['muro: "/muro?demo=1",', 'muro: "",'],
    ['rollo: "/rollo?demo=1",', 'rollo: "",'],
    ['canciones: true,', 'canciones: false,'],
    ["if (c && b){ c.value = 'modelo'; b.click(); }", ''],
    ["if (f) f.insertAdjacentHTML(", 'if (false) f.insertAdjacentHTML('],
  ];
  for (const [a, b] of pares){
    if (html.split(a).length !== 2) throw new Error('panelmodelo cambió, no encuentro: ' + a);
    html = html.replace(a, b);
  }
  return html;
}

(async () => {
  fs.mkdirSync(OUT, {recursive:true});
  const b = await chromium.launch();
  const c = await b.newContext({viewport:{width:VW,height:VH}, deviceScaleFactor:DPR, hasTouch:true, isMobile:true});
  await c.grantPermissions(['clipboard-read', 'clipboard-write'], {origin: BASE});
  const p = await c.newPage();
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  p.on('dialog', d => d.dismiss());
  await p.route('**/panelmodelo/', async r => {
    const res = await r.fetch();
    await r.fulfill({response: res, body: cambiar(await res.text())});
  });
  await p.goto(BASE + '/panelmodelo/', {waitUntil:'networkidle'});
  await p.waitForTimeout(900);
  const cdp = await c.newCDPSession(p);
  const cuadros = [];
  cdp.on('Page.screencastFrame', f => {
    cuadros.push({t: f.metadata.timestamp, data: f.data});
    cdp.send('Page.screencastFrameAck', {sessionId: f.sessionId}).catch(()=>{});
  });
  const toques = [], marcas = {};
  const t0 = Date.now() / 1000;
  const ahora = () => Date.now() / 1000 - t0;
  const marca = n => { marcas[n] = ahora(); };
  await cdp.send('Page.startScreencast', {format:'jpeg', quality:92, maxWidth:VW*DPR, maxHeight:VH*DPR, everyNthFrame:1});
  await p.evaluate(()=>{ document.body.style.outline = '0 solid transparent'; });
  const espera = ms => p.waitForTimeout(ms);
  async function tocar(sel){
    const r = await p.locator(sel).first().boundingBox();
    const x = r.x + r.width/2, y = r.y + r.height/2;
    toques.push({ini: ahora(), fin: ahora() + .25, x: x/VW, y: y/VH});
    await p.touchscreen.tap(x, y);
  }
  /* scroll suave, como un dedo: arranca y frena */
  async function ir(y, ms){
    await p.evaluate(async ([y, ms]) => {
      const y0 = scrollY, t0 = performance.now();
      await new Promise(ok => { (function f(t){ const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2;
        scrollTo(0, y0 + (y - y0) * e); k < 1 ? requestAnimationFrame(f) : ok(); })(t0); });
    }, [y, ms]);
  }
  const arriba = async sel => p.evaluate(s => { const e = document.querySelector(s); return e ? scrollY + e.getBoundingClientRect().top : 0; }, sel);

  /* ── el guion ── */
  marca('clave'); await espera(700);
  await tocar('#clave-input');
  await p.keyboard.type('emilia18', {delay: 110}); await espera(350);
  await tocar('#gate-btn');
  marca('resumen'); await espera(2600);
  await ir(await arriba('.stats') - 120, 1300); await espera(900);
  await ir(await arriba('#ultimas') - 90, 1300); await espera(1500);
  await ir(0, 700);
  marca('invitados'); await tocar('[data-ir="invitados"]'); await espera(1500);
  await ir(await arriba('#inv-cuerpo article') - 150, 1100); await espera(500);
  await tocar('#inv-cuerpo article .copiar'); await espera(1700);
  await ir(0, 600);
  marca('mesas'); await tocar('[data-ir="mesas"]'); await espera(1600);
  await ir(330, 1300); await espera(1100);
  await ir(0, 500);
  marca('comidas'); await tocar('[data-ir="comidas"]'); await espera(2400);
  marca('mensajes'); await tocar('[data-ir="mensajes"]'); await espera(1500);
  await ir(260, 1300); await espera(1600);
  marca('fin');

  const dur = ahora();
  await cdp.send('Page.stopScreencast');
  await b.close();
  if (!cuadros.length) throw new Error('no llegó ningún cuadro');
  const dir = path.join(OUT, 'a');
  fs.rmSync(dir, {recursive:true, force:true}); fs.mkdirSync(dir, {recursive:true});
  const base = cuadros[0].t, total = Math.floor(dur * FPS);
  let j = 0;
  for (let i = 0; i < total; i++){
    const t = base + i / FPS;
    while (j + 1 < cuadros.length && cuadros[j+1].t <= t) j++;
    fs.writeFileSync(path.join(dir, String(i).padStart(4,'0') + '.jpg'), Buffer.from(cuadros[j].data, 'base64'));
  }
  const corr = base - t0;
  const info = {a: {cuadros: total, dur: total / FPS,
    toques: toques.map(x => ({...x, ini: x.ini - corr, fin: x.fin - corr})),
    marcas: Object.fromEntries(Object.entries(marcas).map(([k, v]) => [k, +(v - corr).toFixed(3)]))}};
  fs.writeFileSync(path.join(OUT, 'toques.js'), 'window.__TOQUES=' + JSON.stringify(info) + ';');
  console.log(`  panel: ${cuadros.length} cuadros pintados → ${total} a ${FPS} fps (${dur.toFixed(1)} s)`);
  console.log('  marcas:', JSON.stringify(info.a.marcas));
  if (errores.length){ console.log('  ERRORES JS: ' + errores.join(' | ')); process.exit(1); }
})().catch(e => { console.log('SE CORTÓ: ' + e.message); process.exit(1); });
