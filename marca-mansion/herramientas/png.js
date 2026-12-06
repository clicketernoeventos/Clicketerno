// node png.js <carpeta logos> : PNG transparente de 2000 px de ancho por SVG; isotipo, ícono y favicon a 512
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const dir=process.argv[2];const b=await chromium.launch();const p=await b.newPage();
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.svg'))){
  const s=fs.readFileSync(path.join(dir,f),'utf8');const [,w,h]=s.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/).map(Number);
  const W=/icono|favicon|isotipo/.test(f)?512:2000, H=Math.round(W*h/w);
  await p.setViewportSize({width:W,height:H});
  await p.setContent(`<style>html,body{margin:0;background:transparent}</style><img src="data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}" width="${W}" height="${H}" style="display:block">`);
  await p.screenshot({path:path.join(dir,f.replace('.svg','.png')),omitBackground:true});
}
await b.close();})();
