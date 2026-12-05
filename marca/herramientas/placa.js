// Saca el PNG de una placa a la medida exacta del formato.
// Uso: node marca/herramientas/placa.js marca/placas/<archivo>.html [post|historia|cuadrada|og] [salida.png]
// Necesita el servidor de pruebas: python3 pruebas/servidor.py 8099 (sirve la raíz del repo).
const {chromium}=require('playwright'), path=require('path');
const MED={post:[1080,1350],historia:[1080,1920],cuadrada:[1080,1080],og:[1200,630]};
(async()=>{
  const [,,html,f='post',sal]=process.argv;
  if(!html||!MED[f]){console.error('uso: placa.js <html> [post|historia|cuadrada|og] [salida.png]');process.exit(1);}
  const rel=path.relative(path.join(__dirname,'..','..'),path.resolve(html)).split(path.sep).join('/');
  const salida=sal||html.replace(/\.html$/,`-${f}.png`);
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:MED[f][0],height:MED[f][1]},deviceScaleFactor:1});
  await p.goto(`http://localhost:8099/${rel}?f=${f}`,{waitUntil:'networkidle'});
  await p.evaluate(()=>document.fonts.ready);
  // lo que se sale: texto o logo que pasa el borde (los aros se cortan a propósito)
  const sale=await p.evaluate(()=>[...document.querySelectorAll('body *:not(.aro):not(script)')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||r.bottom>innerHeight+1||r.left<-1||r.top<-1)}).map(e=>e.tagName.toLowerCase()+(e.className?'.'+e.className:'')));
  await p.screenshot({path:salida});
  await b.close();
  console.log(`✓ ${salida} (${MED[f].join('x')})`+(sale.length?'  ⚠ se sale del borde: '+sale.join(', '):''));
})();
