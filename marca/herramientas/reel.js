// node marca/herramientas/reel.js <url> <carpeta> [segundos sueltos...]  (30 cuadros/s, 22 s)
const {chromium}=require('playwright');
(async()=>{const [url,dir,...sueltos]=process.argv.slice(2);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto(url,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
const ts=sueltos.length?sueltos.map(Number):[...Array(660)].map((_,i)=>i/30);
for(let i=0;i<ts.length;i++){await p.evaluate(t=>seek(t),ts[i]);
await p.screenshot({path:`${dir}/${String(i).padStart(4,'0')}.jpg`,quality:93,type:'jpeg'});}
await b.close()})();
