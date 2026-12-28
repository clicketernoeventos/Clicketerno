/* Pinta escena.html y la pasa a video.
     node render.js <salida.mp4> [audio.wav]          todo, con barrido de cámara
     node render.js --ver <carpeta> 0,16,40-60:4 ...  cuadros sueltos, para mirar
   Se reparte en varios navegadores; cada cuadro es el promedio de SUB
   sub-cuadros (medio cuadro de obturador abierto). */
const { chromium } = require('playwright'); const { spawn, execFileSync } = require('child_process'); const fs=require('fs'), path=require('path');
const SUB=+(process.env.SUB||6), OBT=+(process.env.OBT||.6), NAV=+(process.env.NAV||4);
async function abre(){ const b=await chromium.launch({args:['--allow-file-access-from-files','--disable-gpu']}); const p=await (await b.newContext({viewport:{width:1080,height:1920}})).newPage(); const er=[]; p.on('pageerror',e=>er.push(e.message));
  await p.goto('file://'+__dirname+'/escena.html'); await p.waitForFunction('window.__listo||window.__error',{timeout:60000}); const e=await p.evaluate('window.__error'); if (e||er.length) throw new Error(e||er[0]); const cdp=await p.context().newCDPSession(p);
  return {b,p,er,foto:async(f,q=95)=>{ await p.evaluate(f=>window.pintar(f),f); return Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:q,optimizeForSpeed:true})).data,'base64'); }}; }
(async()=>{ const a=process.argv.slice(2);
  if (a[0]==='--ver'){ fs.mkdirSync(a[1],{recursive:true}); const l=[]; for (const q of a.slice(2).join(',').split(',')){ const m=/^(\d+)-(\d+):(\d+)$/.exec(q); if (m) for (let i=+m[1];i<=+m[2];i+=+m[3]) l.push(i); else l.push(+q); }
    let i=0; await Promise.all([...Array(Math.min(3,l.length))].map(async()=>{ const n=await abre(); while(i<l.length){ const f=l[i++]; fs.writeFileSync(path.join(a[1],String(f).padStart(4,'0')+'.jpg'),await n.foto(f,85)); } if (n.er.length) console.log('ERR',n.er[0]); await n.b.close(); })); console.log(l.length+' cuadros'); return; }
  const total=+(process.env.HASTA||992), t0=Date.now(), dir=path.join(__dirname,'img/partes'); fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true}); const B=32; const tr=[]; for (let i=0;i<total;i+=B) tr.push([i,Math.min(total,i+B)]); let k=0;
  await Promise.all([...Array(NAV)].map(async()=>{ const n=await abre(); while(k<tr.length){ const j=k++, [x,y]=tr[j]; const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(30*SUB),'-i','-','-vf',`format=gbrp,tmix=frames=${SUB},select='eq(mod(n\\,${SUB})\\,${SUB-1})',setpts=N/30/TB,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`,'-r','30','-c:v','libx264','-preset','veryfast','-crf','8','-pix_fmt','yuv420p',path.join(dir,String(j).padStart(3,'0')+'.mp4')],{stdio:['pipe','inherit','inherit']}); const fin=new Promise((ok,no)=>ff.on('close',c=>c?no(new Error('ffmpeg '+c)):ok()));
      for (let f=x;f<y;f++) for (let s=0;s<SUB;s++){ const bf=await n.foto(f+s/SUB*OBT); if (!ff.stdin.write(bf)) await new Promise(r=>ff.stdin.once('drain',r)); } ff.stdin.end(); await fin; }
    if (n.er.length) console.log('ERR',n.er[0]); await n.b.close(); }));
  fs.writeFileSync(dir+'/l.txt',tr.map((_,j)=>`file '${String(j).padStart(3,'0')}.mp4'`).join('\n')); console.log('pintado en '+((Date.now()-t0)/1000|0)+' s');
})().catch(e=>{ console.log('SE CORTÓ: '+e.message); process.exit(1); });
