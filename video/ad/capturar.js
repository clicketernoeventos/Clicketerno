/* Filma la invitación de verdad para el aviso de Instagram (escena.html).

   EN CÁMARA LENTA: el reloj de la página (Date, performance, los
   temporizadores, las animaciones del CSS y los videos) corre LENTO
   veces más despacio, y cada cuadro se anota con su hora. Después se
   acomoda a 30 por segundo: así sale fluido aunque la máquina no dé.

   Se cambian, en la copia que recibe el navegador y no en el repo: la
   fecha de la fiesta, el salón, el alias y el CVU (un aviso lo ve cualquiera) y la
   dirección de la planilla, que apunta a una de mentira: acá no se manda
   nada a ningún lado.

       BASE=http://127.0.0.1:8099 node video/ad/capturar.js [clip ...] */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8099';
const OUT = path.join(__dirname, 'img');
const LENTO = +(process.env.LENTO || 12), FPS = 30, DPR = 2, VW = 390, VH = 812;

function cambiar(h){
  const pares = [
    [/fiesta: "[^"]+"/, 'fiesta: "2027-08-14T21:00:00-03:00"'],
    [/alias: "[^"]+"/, 'alias: "tu.alias.aca"'],
    [/cbu: "[^"]+"/, 'cbu: ""'],
    [/endpoint: "[^"]+"/, 'endpoint: "' + BASE + '/__planilla"'],
  ];
  for (const [a, b] of pares){ if (!a.test(h)) throw new Error('la tarjeta cambió: ' + a); h = h.replace(a, b); }
  h = h.replace(/La Mansi[oó]n del Rey/gi, m => m===m.toUpperCase() ? 'TU SALÓN' : 'Tu salón').replace(/Vera Mujica 68/gi, 'Tu dirección').replace(/coordenadas: "[^"]+"/, 'coordenadas: "Rosario"');   // ni el salón ni la calle de verdad
  return h;
}
const RELOJ = `(() => { const K = ${LENTO};
  const pn = performance.now.bind(performance), dn = Date.now, p0 = pn(), d0 = dn(), D = Date;
  performance.now = () => p0 + (pn() - p0) / K;
  const ahora = () => Math.floor(d0 + (dn() - d0) / K);
  window.Date = class extends D { constructor(...a){ if (a.length) super(...a); else super(ahora()); } static now(){ return ahora(); } };
  const st = window.setTimeout, si = window.setInterval, ra = window.requestAnimationFrame;
  window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) * K, ...a);
  window.setInterval = (f, ms, ...a) => si(f, (ms || 0) * K, ...a);
  window.requestAnimationFrame = f => ra(() => f(performance.now()));
  const pl = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function(){ this.playbackRate = 1 / K; return pl.call(this); };
})()`;

async function grabar(nombre, url, opc, guion){
  const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=' + DPR]});
  const c = await b.newContext({viewport:{width:VW,height:VH}, deviceScaleFactor:DPR, hasTouch:true, isMobile:true, locale:'es-AR', timezoneId:'America/Argentina/Buenos_Aires'});
  await c.addInitScript(RELOJ);
  const p = await c.newPage(); const errores = [];
  p.on('pageerror', e => errores.push(e.message)); p.on('dialog', d => d.dismiss());
  await c.grantPermissions(['clipboard-read','clipboard-write'], {origin: BASE});
  await p.route('**/*', r => { const u = r.request().url();
    if (u.includes('/__planilla')) return r.fulfill({status:200, contentType:'application/json', body:'{"ok":true}'});
    if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) return /fonts\.g/.test(u) ? r.continue() : r.abort();
    r.continue(); });
  if (opc.cambiar) await p.route('**' + url, async r => { const res = await r.fetch(); await r.fulfill({response:res, body: opc.cambiar(await res.text())}); });
  await p.goto(BASE + url, {waitUntil:'load'}); await p.waitForTimeout(1500);
  const cdp = await c.newCDPSession(p);
  const rate = async k => { await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', {playbackRate: k}); };
  const cuadros = [], marcas = {}, toques = []; let t0 = 0;
  cdp.on('Page.screencastFrame', f => { cuadros.push({t:f.metadata.timestamp, data:f.data}); cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{}); });
  const ahora = () => (Date.now()/1000 - t0) / LENTO;
  const h = { p, rate, ahora,
    espera: ms => p.waitForTimeout(ms * LENTO),
    marca: n => { marcas[n] = +ahora().toFixed(2); },
    async rodar(){ await p.addStyleTag({content:'#guiaRotulo{display:none!important}'}); await rate(1/LENTO); t0 = Date.now()/1000;
      await cdp.send('Page.startScreencast', {format:'jpeg', quality:90, maxWidth:VW*DPR, maxHeight:VH*DPR, everyNthFrame:1});
      await p.evaluate(()=>{ const d=document.createElement('i'); d.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;z-index:99999'; document.body.append(d); let n=0; (function f(){ d.style.background=(n++&1)?'#000':'#010101'; requestAnimationFrame(f); })(); }); },
    async tocar(sel, n=0){ const r = await p.locator(sel).nth(n).boundingBox(); const x=r.x+r.width/2, y=r.y+r.height/2;
      toques.push({t:+ahora().toFixed(2), x:x/VW, y:y/VH}); await p.touchscreen.tap(x,y); },
    saltar: (sel, extra=0) => p.evaluate(([s,e])=>{ const r=document.querySelector(s).getBoundingClientRect(); scrollTo(0, scrollY+r.top+e); }, [sel,extra]),
    ir: (sel, ms, extra=0) => p.evaluate(async ([sel,ms,extra])=>{ const r=document.querySelector(sel).getBoundingClientRect(), y0=scrollY, d=y0+r.top+extra, t0=performance.now();
      await new Promise(ok=>{(function f(){ const k=Math.min(1,(performance.now()-t0)/ms), e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2; scrollTo(0,y0+(d-y0)*e); k<1?requestAnimationFrame(f):ok(); })();}); }, [sel,ms,extra]),
    lineal: (sel, ms, d0, d1) => p.evaluate(async ([sel,ms,d0,d1])=>{ const r=document.querySelector(sel).getBoundingClientRect(), b=scrollY+r.top, t0=performance.now();
      await new Promise(ok=>{(function f(){ const k=Math.min(1,(performance.now()-t0)/ms); scrollTo(0,b+d0+(d1-d0)*k); k<1?requestAnimationFrame(f):ok(); })();}); }, [sel,ms,d0,d1]),
  };
  await guion(h);
  const dur = ahora(); await cdp.send('Page.stopScreencast').catch(()=>{}); await b.close();
  const dir = path.join(OUT, nombre); fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true});
  const total = Math.floor(dur*FPS); let j=0;
  for (let i=0;i<total;i++){ const t = t0 + i/FPS*LENTO; while (j+1<cuadros.length && cuadros[j+1].t<=t) j++; fs.writeFileSync(path.join(dir,String(i).padStart(4,'0')+'.jpg'), Buffer.from(cuadros[j].data,'base64')); }
  fs.writeFileSync(path.join(OUT, nombre+'.json'), JSON.stringify({n:total, toques, marcas}));
  console.log(`${nombre}: ${cuadros.length} pintados → ${total} · ${JSON.stringify(marcas)}` + (errores.length?' ERR '+errores[0]:''));
}
const P = {cambiar};
/* deja la invitación abierta y despierta, sin filmar la entrada */
async function abrir(h, sel, extra){
  await h.p.evaluate(()=>{ document.querySelector('#sobre').classList.add('va'); document.querySelector('#abrir').click(); });
  await h.p.waitForTimeout(700*LENTO + 400);
  if (sel){ await h.saltar(sel, extra); await h.p.waitForTimeout(700); }
}
/* Las portadas de "Cada una, distinta": diseños de verdad, sin la cara de
   nadie y con OTRO nombre, otra fecha y otro salón. Así el aviso muestra lo
   que hacemos sin usar datos ni fotos de ninguna familia. */
const disfraz = (de, a, mas=[]) => ({ cambiar(h){
  h = h.replace(new RegExp('\\b'+de+'\\b','g'), a);
  if (!/fiesta: *"[^"]+"/.test(h)) throw new Error('la tarjeta cambió: '+de);
  h = h.replace(/fiesta: *"[^"]+"/, 'fiesta: "2027-10-16T21:00:00-03:00"').replace(/(\n *)fecha: *"[^"]+"/, '$1fecha: "2027-10-16"')
       .replace(/(\n *(?:lugar): *)"[^"]*"/, '$1"Tu salón"').replace(/(\n *(?:calle|ciudad|alias|titular|endpoint|coordenadas): *)"[^"]*"/g, '$1""');
  for (const [x,y] of mas){ if (!x.test(h)) throw new Error('la tarjeta cambió: '+x); h = h.replace(x, y); }
  return h; } });
const tapa = (n, de, a, sel, seg, mas) => () => grabar('p-'+n, '/'+n+'/', disfraz(de, a, mas), async h => { await h.rodar(); await h.espera(80);
  if (sel==='afiche') await h.p.evaluate(()=>{ document.querySelector('#sobre').classList.add('va'); document.querySelector('#abrir').click(); }); else await h.tocar(sel);
  h.marca('abre'); await h.espera(seg*1000); });
const PORTADAS = {
  'p-luz': tapa('luz','Luz','Sol','afiche',2.6),
  'p-sophia15': tapa('sophia15','Sophia','Olivia','#abrir',2.8),
  'p-chiara15': tapa('chiara15','Chiara','Renata','#abrir',2.9,[[/chiara <span class="n2">[^<]*/,'renata <span class="n2">fest']]),
  'p-malena15': tapa('malena15','Malena','Martina','#abrir',3.2),
  'p-gonzalo50': tapa('gonzalo50','Gonzalo','Marcelo','#empezar',5.2),
  'p-rebecca15': tapa('rebecca15','Rebecca','Victoria','afiche',2.6),
};
const CLIPS = {
  entrada: () => grabar('entrada','/pia18/',P, async h => { await h.rodar(); await h.espera(200); await h.tocar('#empezar'); h.marca('toque'); await h.espera(5900);
    await h.p.evaluate(()=>document.querySelector('#abrir').click()); h.marca('entrar'); await h.espera(1500); }),
  cine: () => grabar('cine','/pia18/',P, async h => { await abrir(h,'#cine1',-250); await h.p.waitForTimeout(800); await h.rodar(); await h.espera(5700); }),
  ocho: () => grabar('ocho','/pia18/',P, async h => { await abrir(h,'#dieciocho',-60); await h.rodar(); const alto = await h.p.evaluate(()=>document.querySelector('#dieciocho').offsetHeight-innerHeight);
    await h.lineal('#dieciocho', 1500, 0, alto*.5); h.marca('pum'); await h.espera(1300); await h.lineal('#dieciocho', 600, alto*.5, alto); }),
  rollo: () => grabar('rollo','/pia18/',P, async h => { await abrir(h,'#rollo',10); await h.rodar(); const alto = await h.p.evaluate(()=>document.querySelector('#rollo').offsetHeight-innerHeight);
    await h.espera(200); await h.lineal('#rollo', 3200, 0, alto); await h.espera(200); }),
  fecha: () => grabar('fecha','/pia18/',P, async h => { await abrir(h,'#sFecha',-620); await h.rodar(); await h.ir('#sFecha', 700, -10); h.marca('ahi'); await h.espera(1800); }),
  mapa: () => grabar('mapa','/pia18/',P, async h => { await abrir(h,'#mapa',-700); await h.rodar(); await h.ir('#mapa', 2000, -70); h.marca('llego'); await h.espera(1600); }),
  trivia: () => grabar('trivia','/pia18/',P, async h => { await abrir(h,'#trivia',-20); await h.p.waitForTimeout(3000); await h.rodar(); await h.espera(400); await h.tocar('#tCaja button',1); h.marca('toque'); await h.espera(1700); }),
  dress: () => grabar('dress','/pia18/',P, async h => { await abrir(h,'#dress',-500); await h.rodar(); await h.ir('#dress', 1200, 30); await h.lineal('#dress', 1400, 30, 230); }),
  musica: () => grabar('musica','/pia18/',P, async h => { await abrir(h,'#musica',-20); await h.p.waitForTimeout(3000); await h.rodar(); await h.espera(200); await h.tocar('#fCancion');
    for (const l of 'La del verano'){ await h.p.keyboard.type(l); await h.espera(55); } h.marca('listo'); await h.espera(700); }),
  confirmar: () => grabar('confirmar','/pia18/',P, async h => { await abrir(h,'#confirmar',60); await h.p.waitForTimeout(3000); await h.rodar(); await h.espera(150); await h.p.locator('#fNombre').focus();
    for (const l of 'Sofi Ramos'){ await h.p.keyboard.type(l); await h.espera(45); } await h.p.evaluate(()=>document.activeElement.blur());
    h.marca('nombre'); await h.espera(200); await h.tocar('.radios label',0); h.marca('voy'); await h.espera(450); await h.ir('#enviar', 500, -560); await h.espera(150); await h.tocar('#enviar'); h.marca('enviar'); await h.espera(120); await h.saltar('#yaFue', -230); h.marca('gracias'); await h.espera(1500); }),
  regalo: () => grabar('regalo','/pia18/',P, async h => { await abrir(h,'#regalo',-60); await h.p.waitForTimeout(3000); await h.rodar(); await h.espera(350); await h.tocar('#copiar'); h.marca('copiar'); await h.espera(1500); }),
  /* el panel de la fiesta, con los datos inventados de /panelmodelo */
  panel: () => grabar('panel','/panelmodelo/',{cambiar(h){ for (const [a,b] of [['"Los 18 de Violeta (MODELO)"','"Los 18 de Violeta"'],["if (c && b){ c.value = 'modelo'; b.click(); }",''],["if (f) f.insertAdjacentHTML(",'if (false) f.insertAdjacentHTML('],['puerta: true,','puerta: false,'],['muro: "/muro?demo=1",','muro: "",'],['rollo: "/rollo?demo=1",','rollo: "",']]){ if (!h.includes(a)) throw new Error('panelmodelo cambió: '+a); h=h.replace(a,b); } return h; }}, async h => {
    const cl = h.p.locator('input[type=password], #clave').first(); await cl.fill('modelo'); await h.rodar(); await h.espera(100); await cl.press('Enter'); h.marca('entra'); await h.espera(1500);
    for (const v of ['invitados','mesas']){ await h.tocar(`[data-ir="${v}"]`); h.marca(v); await h.espera(1100); } }),
  ...PORTADAS,
};
(async()=>{ fs.mkdirSync(OUT,{recursive:true}); const pide = process.argv.slice(2); const lista = pide.length?pide:Object.keys(CLIPS);
  let i=0; const uno = async()=>{ while(i<lista.length){ const k=lista[i++]; try{ await CLIPS[k](); }catch(e){ console.log(k+' SE CORTÓ: '+e.message.split('\n')[0]); } } };
  await uno(); process.exit(0);
})();
