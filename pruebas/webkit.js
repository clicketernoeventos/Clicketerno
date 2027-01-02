/* EL MOTOR DE SAFARI (WebKitGTK), lo más parecido a un iPhone que corre acá.
   Recorre muro, pantalla, rollo y panel con una nube de mentira. El navegador
   de prueba no guarda nada en disco: se porta como la navegación privada, y así
   encontró que ahí la foto pendiente no quedaba guardada.
   Necesita: apt-get install webkit2gtk-driver. Sin eso se saltea.
   xvfb-run -a env -u HTTPS_PROXY -u https_proxy -u HTTP_PROXY -u http_proxy \
     WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS=1 node pruebas/webkit.js */
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');const R=path.join(__dirname,'..'),S=process.env.FOTOS||fs.mkdtempSync(path.join(require('os').tmpdir(),'wk-')),BIN=['4.1','6.0'].map(v=>'/usr/lib/x86_64-linux-gnu/webkit2gtk-'+v+'/MiniBrowser').find(f=>fs.existsSync(f));
if(!BIN){console.log('salteada: falta WebKit (apt-get install webkit2gtk-driver)');process.exit(0)}
const dormir=ms=>new Promise(r=>setTimeout(r,ms));const JPG=fs.readFileSync(path.join(R,'pruebas','webkit_foto.jpg'));fs.writeFileSync(S+'/foto.jpg',JPG);
const bd={cam:true,rev:false,hora:null,n:0,album:new Map(),resp:new Map(),items:[],cae:false,log:[]};
const mime={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',webp:'image/webp',json:'application/json'};
http.createServer((q,r)=>{const t=[];q.on('data',d=>t.push(d));q.on('end',()=>{const raw=Buffer.concat(t),u=q.url;let b={};try{b=JSON.parse(raw)}catch(e){}
 const J=(d,s=200)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(d))};
 if(/^\/(rest|storage)\//.test(u)){bd.log.push(q.method+' '+u.slice(0,70));if(bd.cae)return q.socket.destroy();
  const ev={codigo:'QUI-WEBK11',nombre:'Los 15 de Ana',fecha:'2027-01-02',tono:'#A8C8EA',camara:bd.cam,cupo_fotos:24,cerrado:false,moderar:false,revelado:bd.rev,revela_en:bd.hora,creado:1};
  if(/ce_evento_publico/.test(u))return J(ev);if(/\/ce_eventos/.test(u))return J([ev]);
  if(/ce_mi_rollo/.test(u))return J({token:b.p_token,nombre:b.p_nombre,disparos:bd.n,cupo:24,camara:true,cerrado:false,revelado:bd.rev,revela_en:bd.hora});
  if(/ce_tomar_foto/.test(u)){bd.n++;return J({restantes:24-bd.n})}
  const fs_=[...bd.album.keys()].filter(k=>!/-min/.test(k)).map((k,i)=>({id:i,ruta:k,nombre:'Ana'}));
  if(/ce_album_de/.test(u))return J({revelado:bd.rev,mias:fs_,todas:fs_,total_fotos:fs_.length,total_invitados:1});
  if(/object\/sign\/ce-rollos/.test(u)&&q.method==='POST')return J((b.paths||[]).map(p=>({path:p,signedURL:'/object/sign/ce-rollos/'+p+'?token=x'})));
  if(q.method==='GET'&&/object\//.test(u)){const k=decodeURIComponent(u.split(/ce-(?:rollos|medios)\//)[1]||'').split('?')[0];r.writeHead(200,{'content-type':'image/jpeg'});return r.end(bd.album.get(k)||JPG)}
  const m=/object\/(ce-[a-z]+)\/(.+)$/.exec(u);if(m&&q.method==='POST'){(m[1]==='ce-respaldo'?bd.resp:bd.album).set(m[2],raw);return J({Key:'ok'})}
  if(/ce_items_de/.test(u))return J(bd.items.map(i=>({...i,estado:'aprobado'})));if(/ce_items/.test(u)&&q.method==='POST'){bd.items.push(b);return J([],201)}return J([]);}
 let f=decodeURIComponent(u.split('?')[0]);if(['/muro','/rollo','/panel'].includes(f))f+='.html';const p=path.join(R,f);if(!p.startsWith(R)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end()}
 let d=fs.readFileSync(p);if(/\.(html|js)$/.test(p))d=d.toString().split('https://kuqlqgrwsospwjexodqa.supabase.co').join('http://127.0.0.1:8197');
 if(/\.html$/.test(p))d=d.replace(/<head>/i,'<head><script>window.__e=[];addEventListener("error",e=>__e.push(String(e.message)));addEventListener("unhandledrejection",e=>__e.push("P "+(e.reason&&e.reason.message||e.reason)));</script>');
 r.writeHead(200,{'content-type':mime[p.split('.').pop()]||'application/octet-stream'});r.end(d)})}).listen(8197);
const W=async(m,p,b)=>{const r=await fetch('http://127.0.0.1:4455'+p,{method:m,body:b?JSON.stringify(b):undefined});const j=await r.json();if(j.value&&j.value.error)throw new Error(j.value.error+' '+j.value.message);return j.value};
let fallas=0;const af=(ok,q,d='')=>{if(!ok)fallas++;console.log((ok?'  ✓ ':'  ✗ ')+q+(ok?'':' → '+String(d).slice(0,350)))};
(async()=>{const wd=spawn('WebKitWebDriver',['--port=4455'],{stdio:'ignore'});await dormir(1000);
 const abrir=async()=>{const s=await W('POST','/session',{capabilities:{alwaysMatch:{'webkitgtk:browserOptions':{binary:BIN,args:['--automation']}}}});const i='/session/'+s.sessionId;await W('POST',i+'/window/rect',{width:430,height:900}).catch(()=>{});
  const js=(c,...a)=>W('POST',i+'/execute/sync',{script:c,args:a});
  const o={v:s.capabilities.browserName+' '+s.capabilities.browserVersion,ir:u=>W('POST',i+'/url',{url:u}),js,hasta:async(c,ms=12000)=>{const t=Date.now();while(Date.now()-t<ms){if(await js('return !!('+c+')').catch(()=>0))return true;await dormir(200)}return false},
   archivo:async(sel,f)=>{const e=await W('POST',i+'/element',{using:'css selector',value:sel});await W('POST',i+'/element/'+Object.values(e)[0]+'/value',{text:f})},foto:async f=>fs.writeFileSync(S+'/'+f,Buffer.from(await W('GET',i+'/screenshot'),'base64')),fin:()=>W('DELETE',i)};return o;};
 const B='http://127.0.0.1:8197';
 try{let p=await abrir();console.log(p.v);
  bd.cam=false;await p.ir(B+'/muro#subir/QUI-WEBK11');af(await p.hasta("document.querySelector('#file')"),'muro: abre',await p.js('return document.body.innerText'));
  const sube=async()=>{await p.js("document.querySelector('#file').hidden=false;document.querySelector('#file').style.cssText='display:block!important;width:90px;height:30px'");await p.archivo('#file',S+'/foto.jpg');return p.hasta("document.querySelector('.previa img')")};
  af(await sube(),'muro: elige una foto');await p.js("document.querySelector('#autor').value='Ana';document.querySelector('#enviar').click()");af(await p.hasta("document.querySelector('#otra')"),'muro: la manda');await dormir(1500);
  const g=[...bd.album.entries()].find(([k])=>!/-min/.test(k));af(bd.items.length===1&&g&&g[1][0]===0xFF&&g[1].length<430*1024,'muro: llegó achicada y en JPG',bd.items.length+' '+(g&&g[1].length));console.log('    peso',g&&Math.round(g[1].length/1024)+' KB');
  const cola="return new Promise(ok=>{const q=indexedDB.open('ce-cola',1);q.onsuccess=()=>{const g=q.result.transaction('pend').objectStore('pend').getAll();g.onsuccess=()=>ok(g.result.length)};q.onerror=()=>ok(-1)})";
  af(await p.js(cola)===0,'muro: no queda nada pendiente');
  await p.js("document.querySelector('#otra').click()");await p.hasta("document.querySelector('#file')");await sube();bd.cae=true;await p.js("document.querySelector('#enviar').click()");af(await p.hasta("/sin subir|no se subió/i.test(document.body.innerText)",25000),'muro: se corta la nube y lo dice',await p.js('return document.body.innerText'));af(await p.js(cola)===1,'muro: la foto queda guardada en el teléfono',await p.js(cola));await p.foto('wk1.png');
  await p.ir(B+'/muro#subir/QUI-WEBK11');await dormir(800);bd.cae=false;await p.js("dispatchEvent(new Event('online'))");let ok=0;for(let k=0;k<40&&!ok;k++){await dormir(500);ok=bd.items.length===2&&await p.js(cola)===0}af(ok,'muro: cierra, vuelve, y sube sola',bd.items.length);
  af(!(await p.js('return __e')).length,'muro: sin errores',await p.js('return __e.join("|")'));
  await p.ir(B+'/muro#pantalla/QUI-WEBK11');await dormir(2500);await p.js("document.querySelector('.modos-sala [data-modo=muro]').click()");await dormir(6000);af(await p.js("return [...document.images].some(i=>/ce-medios/.test(i.src)&&i.naturalWidth>0)"),'pantalla del salón: muestra las fotos',await p.js('return document.body.innerText'));await p.foto('wk2.png');af(!(await p.js('return __e')).length,'pantalla: sin errores',await p.js('return __e.join("|")'));
  bd.cam=true;bd.album.clear();bd.resp.clear();const h=new Date(Date.now()+864e5);bd.hora=h.toISOString();
  await p.ir(B+'/rollo?e=QUI-WEBK11');af(await p.hasta("document.querySelector('#nombreG')"),'rollo: abre');await p.js("document.querySelector('#nombreG').value='Ana';document.querySelector('#entrar').click()");af(await p.hasta("document.querySelector('#disparo')"),'rollo: entra a la cámara');await dormir(3500);
  const viva=await p.js("return !!(document.querySelector('video')&&document.querySelector('video').videoWidth)");console.log('    cámara en vivo:',viva,'·',await p.js("return !!navigator.mediaDevices"));await p.foto('wk3.png');
  if(viva){await p.js("document.querySelector('#disparo').click()")}else{await p.js("document.querySelector('#altNativa').hidden=false;const i=document.querySelector('#altNativa input');i.hidden=false;i.style.cssText='display:block!important;width:90px;height:30px'");await p.archivo('#altNativa input',S+'/foto.jpg')}
  ok=0;for(let k=0;k<30&&!ok;k++){await dormir(400);ok=[...bd.album.keys()].some(k=>!/-min/.test(k))&&bd.resp.size>0}af(ok,'rollo: la foto llega al rollo y al respaldo',[...bd.album.keys()].join());
  await p.ir(B+'/rollo?e=QUI-WEBK11');af(await p.hasta("document.querySelector('#cRestan')&&document.querySelector('#cRestan').textContent==='23'"),'rollo: vuelve y sigue en su cámara, le quedan 23');
  bd.n=24;await p.ir(B+'/rollo?e=QUI-WEBK11&x=1');af(await p.hasta("document.querySelector('#agendar')"),'rollo: terminó, le ofrece el recordatorio');await p.foto('wk4.png');
  bd.hora=null;bd.rev=true;await p.js("dispatchEvent(new Event('visibilitychange'))");af(await p.hasta("/^¡Ya están/.test(document.title)",26000),'rollo: se revela con la página abierta',await p.js('return document.title'));await dormir(6000);await p.foto('wk5.png');af(await p.hasta("document.querySelector('#grillaMias figure img')&&document.querySelector('#grillaMias figure img').naturalWidth>0",40000),'rollo: ve el show y después sus fotos',await p.js('return document.body.innerText'));
  af(!(await p.js('return __e')).length,'rollo: sin errores',await p.js('return __e.join("|")'));
  await p.ir(B+'/panel');af(await p.hasta("document.querySelector('input')"),'panel: abre');af(!(await p.js('return __e')).length,'panel: sin errores',await p.js('return __e.join("|")'));await p.fin();
 }catch(e){fallas++;console.log('✗ se cortó',e.message)}wd.kill();console.log(fallas?'FALLARON '+fallas:'✓ Sin fallas');process.exit(fallas?1:0)})();
