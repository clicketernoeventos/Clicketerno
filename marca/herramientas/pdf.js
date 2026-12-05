// Una página del PDF por sección, del alto justo de la sección (sin blancos ni cortes)
const {chromium}=require('playwright');
(async()=>{const [,,url,dir]=process.argv;const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900}});
await p.emulateMedia({media:'screen',reducedMotion:'reduce'});
await p.goto(url,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
await p.addStyleTag({content:'nav{display:none!important}footer{background:#fff}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}'});
const n=await p.evaluate(()=>document.querySelectorAll('main>*').length);
for(let i=0;i<n;i++){
  const h=await p.evaluate(i=>{const els=[...document.querySelectorAll('main>*')];els.forEach((e,j)=>e.style.display=j===i?'':'none');
    const f=document.querySelector('footer');f.style.display=i===els.length-1?'':'none';const bg=getComputedStyle(els[i]).backgroundColor;document.body.style.background=(bg==='rgba(0, 0, 0, 0)'||i===els.length-1?'#fff':bg);return Math.ceil(document.documentElement.scrollHeight);},i);
  await p.pdf({path:`${dir}/p${String(i).padStart(2,'0')}.pdf`,width:'1280px',height:Math.ceil(h*1.015+24)+'px',printBackground:true,margin:{top:'0',bottom:'0',left:'0',right:'0'}});
}
await b.close();console.log(n);})();
