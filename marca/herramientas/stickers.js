// Stickers de WhatsApp: 512x512, fondo transparente, 16 px de margen (después se pasan a WebP)
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const [,,dir,out]=process.argv; fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:512,height:512}});
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.svg'))){
  const s=fs.readFileSync(path.join(dir,f));
  await p.setContent(`<style>html,body{margin:0;background:transparent}img{position:absolute;inset:16px;width:480px;height:480px;object-fit:contain}</style><img src="data:image/svg+xml;base64,${s.toString('base64')}">`);
  await p.waitForTimeout(100);
  await p.screenshot({path:path.join(out,f.replace('.svg','.png')),omitBackground:true});
}
await b.close();})();
