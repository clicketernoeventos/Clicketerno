/* Saca las imágenes de ads/imagenes desde marca/placas/2026-12-05-ads.html.
   Necesita el servidor de pruebas en el 8099. */
const {chromium}=require('playwright');
const F={logo:[1200,1200,'logo-1200x1200'],cuadrada:[1200,1200,'cuadrada-1200x1200'],horizontal:[1200,628,'horizontal-1200x628']};
(async()=>{const b=await chromium.launch();
for(const [f,[w,h,n]] of Object.entries(F)){const p=await b.newPage({viewport:{width:w,height:h}});
await p.goto('http://localhost:8099/marca/placas/2026-12-05-ads.html?f='+f,{waitUntil:'networkidle'});
await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:'ads/imagenes/'+n+'.png'});console.log('✓',n);await p.close();}
await b.close();})();
