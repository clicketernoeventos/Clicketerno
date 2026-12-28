/* La portada, ya abierta, de cada invitación de MUESTRA (nombres
   inventados): van en la pared del final de "cada una, distinta". Las de
   clientes las filma capturar.js, con otro nombre y otra fecha. */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:8099', OUT = path.join(__dirname, 'img/otras');
const L = { claraybruno:'#lacre', juliayfranco:'#telon', mateoylucas:'#abrir', emiliadisco:'#abrir', magnolia15:'#abrir', lola15:'#empezar', catalina15:'#abrir' };
(async()=>{ fs.mkdirSync(OUT,{recursive:true}); const b = await chromium.launch();
  await Promise.all(Object.entries(L).map(async([n,sel])=>{ try{
    const c = await b.newContext({viewport:{width:390,height:812},deviceScaleFactor:3,isMobile:true,hasTouch:true,locale:'es-AR'}); const p = await c.newPage();
    await p.goto(`${BASE}/${n}/`,{waitUntil:'load'}); await p.waitForTimeout(1500);
    await p.screenshot({path:`${OUT}/${n}-0.jpg`,quality:90,type:'jpeg'});
    const r = await p.locator(sel).first().boundingBox({timeout:3000}); const x=r.x+r.width/2,y=r.y+r.height/2;
    if (n==='claraybruno'){ await p.mouse.move(x,y); await p.mouse.down(); await p.waitForTimeout(1300); await p.mouse.up(); } else await p.touchscreen.tap(x,y);
    await p.waitForTimeout(7000);
    if (n==='lola15') { await p.evaluate(()=>document.querySelector('#abrir').click()); await p.waitForTimeout(2500); }
    await p.screenshot({path:`${OUT}/${n}-1.jpg`,quality:92,type:'jpeg'}); await c.close();
  }catch(e){ console.log(n, e.message.split('\n')[0]); } })); await b.close(); console.log('otras listas'); })();
