/* Graba el MURO EN VIVO andando de verdad (la demostración /muro?demo=1),
   para el comercial escena-muro-comercial.js.

   Dos grabaciones, las dos de la app tal cual:
     a · la pantalla del salón (1280x720, como la ve un proyector): el
         muro pasando las fotos de demo/, con su QR y el contador.
     b · el invitado, en un celular: abre "Probá mandar una foto", elige
         una foto, pone su nombre y la manda; vuelve a la pantalla y la
         foto que mandó ya está proyectada.
   Se esconden la cinta "Demostración" y los mandos de la demo (en la
   copia que recibe el navegador, no en el repo): en una pieza de venta
   no pueden aparecer. Cada cuadro sale del screencast de Chrome pasado
   a 30 por segundo y los toques quedan anotados.

       BASE=http://127.0.0.1:8099 node video/capturar-muro-demo.js */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8099';
const OUT = path.join(__dirname, 'img-muro-demo');
const FPS = 30;
const FOTO = path.join(__dirname, '..', 'demo', '05.jpg');
fs.mkdirSync(OUT, {recursive:true});

const OCULTAR = '<style>#cinta-demo{display:none!important}body.en-demo{--cinta:0px!important;padding-top:0!important}'
  + 'body.en-demo .cabecera,body.en-demo .capa{top:0!important}#recado{display:none!important}</style>';
const OCULTAR_SALA = '<style>#recado,.modos-sala,.botones-sala,.dejar,#completa,#toast,.toast{display:none!important}</style>';

async function grabar(nombre, VW, VH, DPR, movil, url, extraCss, guion){
  const b = await chromium.launch();
  const c = await b.newContext({viewport:{width:VW,height:VH}, deviceScaleFactor:DPR, hasTouch:movil, isMobile:movil});
  const p = await c.newPage();
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  p.on('dialog', d => d.dismiss());
  await p.route(/\/muro(\.html)?(\?.*)?$/, async r => {
    const res = await r.fetch();
    await r.fulfill({response: res, body: (await res.text()).replace('</head>', OCULTAR + extraCss + '</head>')});
  });
  await p.goto(BASE + url, {waitUntil:'networkidle'});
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
  await cdp.send('Page.startScreencast', {format:'jpeg', quality:92, maxWidth:VW*DPR, maxHeight:VH*DPR, everyNthFrame:1});
  const H = {
    p, espera: ms => p.waitForTimeout(ms), marca: n => { marcas[n] = ahora(); },
    async tocarTexto(txt){
      const r = await p.getByText(txt, {exact:false}).first().boundingBox();
      return H.toqueEn(r.x + r.width/2, r.y + r.height/2);
    },
    async tocar(sel){
      const r = await p.locator(sel).first().boundingBox();
      return H.toqueEn(r.x + r.width/2, r.y + r.height/2);
    },
    async toqueEn(x, y){
      toques.push({ini: ahora(), fin: ahora() + .25, x: x/VW, y: y/VH});
      await p.touchscreen.tap(x, y);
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
  return {cuadros: total, dur: total / FPS, VW, VH,
    toques: toques.map(x => ({...x, ini: x.ini - corr, fin: x.fin - corr})),
    marcas: Object.fromEntries(Object.entries(marcas).map(([k, v]) => [k, +(v - corr).toFixed(3)]))};
}


/* c · la pantalla del salón DESPUÉS de que el invitado mandó algo: se hace
   el envío sin grabar (con la ventana del celular), se agranda la ventana
   al tamaño de un proyector y se graba el salón mostrando lo que mandó. */
const MENSAJE = 'Gracias por hacernos parte de esta noche. ¡Los queremos!';
async function grabarSalon(nombre, enviar){
  const VW = 1280, VH = 720, DPR = 1.5;
  const b = await chromium.launch();
  const c = await b.newContext({viewport:{width:390,height:693}, deviceScaleFactor:DPR});
  const p = await c.newPage();
  const errores = []; p.on('pageerror', e => errores.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.route(/\/muro(\.html)?(\?.*)?$/, async r => {
    const res = await r.fetch();
    await r.fulfill({response: res, body: (await res.text()).replace('</head>', OCULTAR + '</head>')});
  });
  await p.goto(BASE + '/muro?demo=1', {waitUntil:'networkidle'});
  await p.waitForTimeout(900);
  await p.getByText('Probá mandar una foto', {exact:false}).first().click(); await p.waitForTimeout(900);
  await enviar(p);
  await p.waitForTimeout(1500);
  await p.setViewportSize({width: VW, height: VH}); await p.waitForTimeout(500);
  await p.getByText('Mirar la pantalla', {exact:false}).first().click();
  await p.addStyleTag({content: OCULTAR_SALA.replace(/<\/?style>/g, '')}); await p.waitForTimeout(200);
  const cdp = await c.newCDPSession(p);
  const cuadros = [];
  cdp.on('Page.screencastFrame', f => { cuadros.push({t: f.metadata.timestamp, data: f.data}); cdp.send('Page.screencastFrameAck', {sessionId: f.sessionId}).catch(()=>{}); });
  const t0 = Date.now() / 1000, ahora = () => Date.now() / 1000 - t0;
  await cdp.send('Page.startScreencast', {format:'jpeg', quality:92, maxWidth:VW*DPR, maxHeight:VH*DPR, everyNthFrame:1});
  await p.waitForTimeout(9000);
  const dur = ahora();
  await cdp.send('Page.stopScreencast'); await b.close();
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
  console.log(`  ${nombre}: ${cuadros.length} cuadros → ${total} a ${FPS} fps (${dur.toFixed(1)} s)`);
  if (errores.length) console.log('  ERRORES JS (' + nombre + '): ' + errores.join(' | '));
  return {cuadros: total, dur: total / FPS, VW, VH, toques: [], marcas: {}};
}

(async () => {
  const info = {};
  /* a · la pantalla del salón */
  info.a = await grabar('a', 1280, 720, 1.5, false, '/muro?demo=1', OCULTAR_SALA, async h => {
    h.marca('muro'); await h.espera(16000); h.marca('fin');
  });
  /* b · el invitado manda una foto */
  info.b = await grabar('b', 390, 693, 2, true, '/muro?demo=1', '', async h => {
    h.marca('inicio'); await h.espera(1200);
    await h.tocarTexto('Probá mandar una foto'); h.marca('subir'); await h.espera(1500);
    await h.p.setInputFiles('input[type=file]', FOTO); h.marca('eligio'); await h.espera(1800);
    await h.p.evaluate(async()=>{ const e=document.querySelector('#autor'); e.scrollIntoView({behavior:'smooth',block:'center'}); await new Promise(r=>setTimeout(r,900)); }); await h.espera(300);
    await h.tocar('#autor'); await h.p.keyboard.type('Sofi', {delay: 150}); await h.espera(600);
    await h.tocar('#enviar'); h.marca('envio'); await h.espera(4500);
    h.marca('fin');
  });
  /* b2 · el invitado escribe un mensaje */
  info.b2 = await grabar('b2', 390, 693, 2, true, '/muro?demo=1', '', async h => {
    h.marca('inicio'); await h.espera(1000);
    await h.tocarTexto('Probá mandar una foto'); h.marca('subir'); await h.espera(1300);
    await h.tocarTexto('Dedicatoria'); h.marca('dedicatoria'); await h.espera(900);
    await h.tocar('#msg'); await h.p.keyboard.type(MENSAJE, {delay: 55}); await h.espera(500);
    await h.p.evaluate(async()=>{ const e=document.querySelector('#autor'); e.scrollIntoView({behavior:'smooth',block:'center'}); await new Promise(r=>setTimeout(r,800)); }); await h.espera(300);
    await h.tocar('#autor'); await h.p.keyboard.type('Sofi', {delay: 130}); await h.espera(500);
    await h.tocar('#enviar'); h.marca('envio'); await h.espera(3500);
    h.marca('fin');
  });
  info.c1 = await grabarSalon('c1', async p => {
    await p.setInputFiles('input[type=file]', FOTO); await p.waitForTimeout(1500);
    await p.fill('#autor', 'Sofi'); await p.click('#enviar');
  });
  info.c2 = await grabarSalon('c2', async p => {
    await p.getByText('Dedicatoria', {exact:true}).first().click(); await p.waitForTimeout(500);
    await p.fill('#msg', MENSAJE); await p.fill('#autor', 'Sofi'); await p.click('#enviar');
  });
  fs.writeFileSync(path.join(OUT, 'toques.js'), 'window.__TOQUES=' + JSON.stringify(info) + ';');
  console.log('  marcas a:', JSON.stringify(info.a.marcas), '\n  marcas b:', JSON.stringify(info.b.marcas));
})().catch(e => { console.log('SE CORTÓ: ' + e.message); process.exit(1); });
