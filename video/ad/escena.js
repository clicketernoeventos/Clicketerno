/* La animación del aviso. TODO cae en la grilla de la música:
   112,5 BPM a 30 c/s = 16 cuadros por negra, 8 por corchea, 64 por compás.
   `f` es siempre el cuadro (puede ser fraccionario: render.js pide varios
   sub-cuadros por cuadro y los promedia, que es el barrido de una cámara
   de verdad). Los mismos números están en sonido.py: si se mueve uno, se
   mueve en los dos. */
const FPS = 30, TOTAL = 992;
const LOG = '../../marca/logos/', MAS = '../../marca/mascota/', PIA = '../../pia18/';
const C = {b:'#FFFFFF', p:'#F5F8FC', t:'#0C1A33', a:'#1F4A8A', c:'#A8C8EA', m:'#F7EFC6', g:'#4A5B78'};
const clamp = (x,a=0,b=1) => Math.min(b, Math.max(a, x));
const inv = (f,a,b) => clamp((f-a)/(b-a));
const lerp = (a,b,k) => a+(b-a)*k;
const oE = k => k>=1?1:1-Math.pow(2,-10*k), iE = k => k<=0?0:Math.pow(2,10*k-10);
const oC = k => 1-Math.pow(1-k,3), iC = k => k*k*k, io = k => k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
const oB = (k,s=1.9) => 1+(s+1)*Math.pow(k-1,3)+s*Math.pow(k-1,2);
const res = (k,v=2.4,a=7) => k<=0?0:k>=1?1:1-Math.pow(2,-a*k)*Math.cos(k*Math.PI*v);
const az = n => { const x = Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x); };
const onda = (f,s) => Math.sin(f*.061+s*2.1)*.6+Math.sin(f*.037+s*5.3)*.4;       // pulso de mano, lento
const W = document.getElementById('w');
const cE = (par, cls, html='', css='') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; e.style.cssText = css; par.append(e); return e; };
const X = (e, o={}) => { const {x=0,y=0,z=0,s=1,sx=1,sy=1,r=0,rx=0,ry=0,o:op=1,cx='-50%',cy='-50%'} = o;
  if (op<=.003){ e.style.visibility='hidden'; return; } e.style.visibility='visible'; e.style.opacity = op;
  e.style.transform = `translate(${cx},${cy}) translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${r}deg) scale(${s*sx},${s*sy})`; };

/* ── las grabaciones ── */
const cache = new Map(); let pend = [];
function trae(src){ if (cache.has(src)){ const v = cache.get(src); cache.delete(src); cache.set(src,v); return v; }
  const p = new Promise((ok,no)=>{ const im = new Image(); im.onload = async()=>{ try{ ok(await createImageBitmap(im)); }catch(e){ no(e); } }; im.onerror = ()=>no(new Error('falta '+src)); im.src = src; });
  cache.set(src,p); if (cache.size>34){ const k = cache.keys().next().value; cache.get(k).then(b=>b.close&&b.close()); cache.delete(k); } return p; }
const N = window.__CLIPS || {};
/* la sombra se desenfoca UNA vez: hecha con filter en cada cuadro duplicaba el tiempo */
const SOM = (()=>{ const c=document.createElement('canvas'); c.width=400; c.height=710; const k=c.getContext('2d'); k.filter='blur(22px)'; k.fillStyle='rgba(12,26,51,.42)'; k.beginPath(); k.roundRect(60,60,280,590,45); k.fill(); return c.toDataURL(); })();
class Fono {
  constructor(par){ const e = this.e = cE(par,'fono'); let h = `<div class="sombra" style="background-image:url(${SOM})"></div>`; const L = 9;
    for (let i=0;i<L;i++){ const u = i/(L-1)*2-1, ins = 5*(1-Math.sqrt(1-u*u*.96)), l = Math.round(lerp(58,30,Math.abs(u)));
      h += `<div class="lam" style="inset:${ins}px;transform:translateZ(${u*24}px);background:linear-gradient(100deg,hsl(217 34% ${l+30}%),hsl(217 40% ${l}%) 22%,hsl(217 45% ${l-14}%) 70%,hsl(217 34% ${l+22}%))"></div>`; }
    h += `<div class="dorso"><img src="${LOG}logo-blanco.svg" style="width:360px"></div><div class="cara"><div class="pant"><canvas width="780" height="1624"></canvas><div class="brillo"></div></div><div class="camara"></div></div>`;
    e.innerHTML = h; this.cv = e.querySelector('canvas'); this.k = this.cv.getContext('2d',{alpha:false}); this.br = e.querySelector('.brillo'); this.so = e.querySelector('.sombra'); this.ult=''; }
  img(src){ if (src===this.ult) return; this.ult = src; pend.push(trae(src).then(b=>{ this.k.drawImage(b,0,0,780,1624); })); }
  clip(n,i){ const t = (N[n]||{n:1}).n; this.img(`img/${n}/${String(clamp(Math.floor(i),0,t-1)).padStart(4,'0')}.jpg`); }
  pon(o){ const {x=0,y=0,z=0,s=1,rx=0,ry=0,r=0,o:op=1,so=1} = o; const e = this.e; e.style.visibility = op<=0?'hidden':'visible';
    e.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${r}deg) scale3d(${s},${s},${s})`;
    this.br.style.backgroundPosition = `${50+ry*1.9+rx*.8+onda(0,1)}% 0`;
    const cs=Math.max(0,Math.cos(ry*Math.PI/180)); this.so.style.transform = `translate3d(${-ry*.5}px,54px,-30px)`; this.so.style.opacity = so*cs*cs*.8; }
}

/* ── las tomas ── */
const TOMAS = [];
function toma(a,b,fondo,arma){ const e = cE(W,'toma','',`background:${fondo};visibility:hidden`); const fn = arma(e); TOMAS.push({a,b,e,fn}); }
/* achica o agranda una letra hasta que mida `w` de ancho */
const ajusta = (e,w) => { e.dataset.w = w; return e; };
const G = (par,txt,w,color,css='') => ajusta(cE(par,'g',txt,`color:${color};${css}`),w);
const I = (par,txt,w,color,css='') => ajusta(cE(par,'i',txt,`color:${color};${css}`),w);
/* el golpe: la palabra cae grande, se pasa un poco y queda */
let INI=0;
const cae = (e,f,f0,o={}) => { if (f0>INI) f0-=4; const {y=0,x=0,r=0,de=2.1,d=7,gira=0,sale=1e9} = o; if (f<f0){ X(e,{o:0}); return; }
  const k = inv(f,f0,f0+d), q = f-f0-d, t = q>0?Math.exp(-q/3.2)*Math.cos(q*.95)*.028:0, fin = inv(f,sale,sale+5);
  X(e,{x:x+(o.vx||0)*iC(fin), y:y+(o.vy||0)*iC(fin), r:r+gira*(1-oC(k))+onda(f,y)*.35, s:lerp(de,1,oC(k))-t*(de>1?1:-1), o:inv(f,f0,f0+1.6)*(1-inv(f,sale+3,sale+5))}); };
/* sube desde abajo de su renglón */
const sube = (e,f,f0,o={}) => { const {y=0,x=0,r=0,d=9} = o; if (f<f0){ X(e,{o:0}); return; } const k = res(inv(f,f0,f0+d+6),2,8);
  X(e,{x,y:y+(1-k)*170,r:r+(1-k)*7+onda(f,y+3)*.3,s:lerp(.72,1,k),o:inv(f,f0,f0+2)}); };
const pega = (e,f,f0,o={}) => { if (f0>INI) f0-=4; const {x=0,y=0,r=-5,sale=1e9} = o; if (f<f0){ X(e,{o:0}); return; } const k = inv(f,f0,f0+6), q = f-f0-6, t = q>0?Math.exp(-q/2.6)*Math.cos(q*1.15):0;
  X(e,{x,y,r:r+(1-oC(k))*-26+t*5+onda(f,x+y)*.8,s:(o.s||1)*(lerp(2.6,1,oC(k))-t*.07),o:inv(f,f0,f0+1.4)*(1-inv(f,sale,sale+3))}); };
/* la cámara que tiembla con cada golpe */
const sacude = (f,golpes,amp=16) => { f=Math.floor(f); let a=0;   /* entero: temblor nítido, sin letras dobles */
  for (const g of golpes) if (f>=g) a += Math.exp(-(f-g)/2.7); a*=amp; return {x:Math.sin(f*2.9)*a, y:Math.cos(f*3.7)*a, r:Math.sin(f*2.3)*a*.035}; };
const latido = (f,cada=16,fuerza=.03) => 1+fuerza*Math.exp(-(f%cada)/3.6);
const cam = (e,f,golpes,amp) => { const q = sacude(f,golpes,amp); e.style.transform = `translate(${q.x}px,${q.y}px) rotate(${q.r}deg) scale(1.02)`; };
const mete = (g,a=20,b=34) => io(inv(g,a,b));
/* rayitas dibujadas a mano alrededor de un golpe */
function rayas(par,color,n=11,r0=.62){ let h=''; for (let i=0;i<n;i++){ const a=i/n*6.283+az(i)*.25, l=.75+az(i+40)*.5; h+=`<path d="M${Math.cos(a)*100*r0} ${Math.sin(a)*100*r0}L${Math.cos(a)*100*l*1.5} ${Math.sin(a)*100*l*1.5}" pathLength="1" stroke="${color}" stroke-width="${3.4+az(i+9)*2.4}" stroke-linecap="round" fill="none"/>`; }
  const e = cE(par,'capa',`<svg viewBox="-100 -100 200 200" style="position:absolute;left:50%;top:50%;width:10px;height:10px">${h}</svg>`,'overflow:visible'); const s=e.firstChild, ps=[...e.querySelectorAll('path')];
  return (f,f0,o={})=>{ const k=inv(f,f0,f0+11); if (f<f0||k>=1){ s.style.visibility='hidden'; return; } s.style.visibility='visible'; const {x=0,y=0,t=900}=o; s.style.width=s.style.height=t+'px'; s.style.margin=`${-t/2+y}px 0 0 ${-t/2+x}px`; ps.forEach(p=>{ p.style.strokeDasharray=`${Math.max(.001,.6*(1-k))} 9`; p.style.strokeDashoffset=-oC(k); }); }; }
/* el subrayado a mano, que "hierve" cada 4 cuadros */
function subraya(par,color,w=600,g=13){ const v=[0,1,2].map(k=>{ const j=i=>(az(i+k*17)-.5)*9; return `M4 ${20+j(1)}C${w*.2} ${2+j(2)} ${w*.42} ${30+j(3)} ${w*.6} ${13+j(4)}S${w*.9} ${8+j(5)} ${w-4} ${16+j(6)}`; });
  const e=cE(par,'',`<svg width="${w}" height="40"><path pathLength="1" fill="none" stroke="${color}" stroke-width="${g}" stroke-linecap="round"/></svg>`,'position:absolute;left:50%;top:50%'); const p=e.querySelector('path');
  return (f,f0,o={})=>{ X(e,{...o,o:f<f0?0:1}); p.setAttribute('d',v[Math.floor(f/4)%3]); p.style.strokeDasharray='1 2'; p.style.strokeDashoffset=1-oC(inv(f,f0,f0+8)); }; }
const aro = (par,color,g) => cE(par,'aro','',`left:50%;top:50%;border-color:${color};border-width:${g}px`);
const ponAro = (e,t,x,y) => { e.style.width=e.style.height=t+'px'; e.style.margin=`${-t/2+y}px 0 0 ${-t/2+x}px`; e.style.visibility=t>4?'visible':'hidden'; };
const dedo = (f3) => { const e=cE(f3,'dedo','','left:0;top:0;transform:translateZ(40px)'); e.style.transformStyle='preserve-3d';
  e.style.visibility='hidden'; return (f,f0,x,y)=>{ const k=inv(f,f0-7,f0), v=inv(f,f0,f0+7); e.style.visibility=f<f0-7||f>f0+7?'hidden':'visible'; e.style.left=(14+x*572)+'px'; e.style.top=(14+y*1191)+'px'; e.style.transform=`translate3d(${(1-oC(k))*150}px,${(1-oC(k))*260}px,34px) scale(${f<f0?lerp(1.25,.82,iC(k)):lerp(.82,1.9,oC(v))})`; e.style.opacity=(f<f0?inv(k,0,.4):1-v); }; };
/* papelitos: rectángulos que salen del centro y caen girando */
function papel(par,n,cols){ const ps=[...Array(n)].map((_,i)=>cE(par,'','',`position:absolute;left:50%;top:50%;width:${18+az(i)*22}px;height:${26+az(i+7)*30}px;background:${cols[i%cols.length]};border-radius:${i%4?4:99}px`));
  return (f,f0,o={})=>{ const t=f-f0; ps.forEach((p,i)=>{ if (t<0||t>70){ p.style.visibility='hidden'; return; } p.style.visibility='visible'; const a=az(i+3)*6.283, v=(o.v||1)*(18+az(i+5)*46), fr=(1-Math.pow(.9,t))/.1;
    const x=(o.x||0)+Math.cos(a)*v*fr*.62, y=(o.y||0)+Math.sin(a)*v*fr*.9-v*.25*fr+.34*t*t*.8; p.style.transform=`translate(-50%,-50%) translate(${x}px,${y}px) rotate(${az(i)*360+t*(az(i+2)-.5)*34}deg) rotateX(${t*(9+az(i)*16)}deg)`; }); }; }

/* ═══ 1 · la invitación, de entrada (0–64) ═══ */
const HOY=117, DIEZ8=149, SAVE=10;      // cuadros de la entrada, contados desde el toque
toma(0,64,C.a,e=>{ const k=cE(e,'capa'); k.style.overflow='visible';
  const a1=aro(k,C.c,70), a2=aro(k,'#2C5C96',150); const esc=cE(k,'esc'), F=new Fono(esc);
  const t1=cE(k,'cinta','Esto es una',`top:50%;background:${C.b};color:${C.t}`), t2=cE(k,'cinta','Invitación',`top:50%;background:${C.m};color:${C.t}`); ajusta(t1,640); ajusta(t2,930);
  const s=[['Se abre',C.c,C.t,-330,130,-9],['Suena',C.b,C.t,350,300,7],['Se mueve',C.t,C.b,-300,640,-6]].map(q=>[cE(k,'st',q[0],`top:50%;background:${q[1]};color:${q[2]};font-size:62px`),q]);
  const ry=rayas(k,C.b);
  return f=>{ cam(k,f,[0,8,16,32,48],22);
    const T=(N.entrada||{marcas:{toque:.2,entrar:6}}).marcas, B=T.toque*30;
    if (f<16) F.clip('entrada',B+HOY+f*.72);                                          // HOY
    else if (f<32) F.clip('entrada',B+DIEZ8+(f-16)*.9);                           // 18
    else F.clip('entrada',T.entrar*30+SAVE+(f-32)*1.25);                          // SAVE THE DATE
    const q=io(inv(f,30,40)), l=f<32?1.94*(1+.05*Math.exp(-(f%16)/4)+(f%16)*.0022):1;
    F.pon({s:lerp(l,1.06*latido(f,16,.045),q), y:lerp(60,300,q), ry:lerp(0,-19+(f-40)*.62,q)+onda(f,1)*2, rx:lerp(0,7,q), r:lerp(0,3-(f-40)*.12,q), so:q});
    ponAro(a1,oE(inv(f,32,50))*1250,250,240); ponAro(a2,oE(inv(f,35,54))*1900,-420,520);
    cae(t1,f,-4,{y:lerp(-668,-712,q),x:-130,r:-4,de:1.5}); cae(t2,f,4,{y:lerp(-490,-534,q),x:20,r:-4,de:2.4});
    s.forEach(([n,p],i)=>pega(n,f,40+i*8,{x:p[3],y:p[4],r:p[5]})); ry(f,32,{y:300,t:1100}); }; });

/* ═══ 2 · qué es: invitaciones digitales (64–128) ═══ */
toma(64,128,C.b,e=>{ const f0=cE(e,'capa','',`background:${C.a}`), k=cE(e,'capa'); k.style.overflow='visible';
  const bl=cE(k,'','',`position:absolute;left:50%;top:50%;background:#fff;border-radius:50%`), a1=aro(k,C.c,90), a2=aro(k,C.m,60); const con=papel(k,46,[C.a,C.c,C.m,C.t]), esc=cE(k,'esc');
  const IM=['ocho/0060','rollo/0060','fecha/0060','mapa/0090','trivia/0045','dress/0055'];
  const cs=IM.map(s=>{ const t=cE(esc,'tarj',`<img src="img/${s}.jpg">`,'width:300px;height:625px'); return t; });
  const F=new Fono(esc);
  const t1=G(k,'Invitaciones',960,C.t,'top:50%'), t2=I(k,'digitales',640,C.a,'top:50%'), sub=subraya(k,C.c,560,16);
  const s=[['XV',C.a,C.b,-390,20,-8],['Casamientos',C.m,C.t,250,120,6],['Cumples',C.c,C.t,-330,560,-6],['Egresados',C.t,C.b,285,640,7]].map(q=>[cE(k,'st',q[0],`top:50%;background:${q[1]};color:${q[2]};font-size:64px`),q]);
  const POS=[[-560,-60,-14],[560,-120,14],[-640,520,-24],[640,430,22],[-330,900,-8],[380,900,10]];
  return f=>{ const g=f-64; cam(k,f,[64,80,96],20); const d=oC(inv(g,0,11))*2900; bl.style.width=bl.style.height=d+'px'; bl.style.margin=`${-d/2+280}px 0 0 ${-d/2}px`; f0.style.visibility=g<12?'visible':'hidden';
    ponAro(a1,oE(inv(g,3,22))*1500,330,360); ponAro(a2,oE(inv(g,6,26))*900,-520,-420);
    F.clip('entrada',(N.entrada?N.entrada.marcas.entrar:6)*30+34+g*.2);
    const v=oC(inv(g,-2,21)); F.pon({s:lerp(.62,.97,oB(inv(g,0,16)))*latido(f,16,.035), y:330, ry:-19+15+lerp(0,-356,v)+(g-20)*.3, rx:6, r:lerp(-14,-2,v)});
    cs.forEach((c,i)=>{ const q=oB(inv(g,9+i*1.3,26+i*1.3),1.5), sal=iC(inv(g,56,66)); X(c,{x:POS[i][0]*q*(1+sal*1.2),y:330+(POS[i][1]-330)*q*(1+sal*.6),z:-260*q,r:POS[i][2]*q+onda(f,i)*2.4,ry:-POS[i][2]*1.2,s:lerp(.3,.98,q),o:inv(g,9+i*1.3,11+i*1.3)}); });
    con(f,66,{y:250,v:1.25}); cae(t1,f,66,{y:-640,r:-2,de:2.3}); cae(t2,f,74,{y:-478,x:90,r:-4,de:1.7}); sub(f,82,{y:-395,x:100,r:-4});
    s.forEach(([n,p],i)=>pega(n,f,88+i*8,{x:p[3],y:p[4],r:p[5]})); }; });

/* ═══ 3 · y adentro lleva todo (128–160), y nos metemos por la O ═══ */
toma(128,160,C.a,e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const t1=G(k,'Y adentro',900,C.b,'top:50%'), t2=G(k,'lleva',560,C.c,'top:50%'), t3=G(k,'todo',900,C.m,'top:50%'), a=aro(k,'#2C5C96',120), ry=rayas(k,C.c,13);
  return f=>{ const g=f-128, z=iE(inv(g,20,32)), s=1+z*38; k.style.transformOrigin='866px 1071px'; const q=sacude(f,[128,136,144],24);
    k.style.transform=`translate(${q.x+(540-866)*Math.min(1,z*6)}px,${q.y+(960-1071)*Math.min(1,z*6)}px) scale(${s})`; ponAro(a,oE(inv(g,0,20))*1700,0,40);
    cae(t1,f,128,{y:-390,r:-3,de:2.2}); cae(t2,f,136,{y:-196,x:-110,r:-3,de:2.2}); cae(t3,f,144,{y:110,de:2.6,d:5}); ry(f,144,{y:130,t:1250}); }; });

/* ═══ 4 · con tu canción (160–208) ═══ */
toma(160,208,C.a,e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const ar=[0,1,2].map(i=>aro(k,i%2?'#2C5C96':C.c,i%2?80:34));
  const bs=[...Array(15)].map((_,i)=>cE(k,'','',`position:absolute;bottom:0;left:${i*72+6}px;width:60px;height:100px;border-radius:18px 18px 0 0;background:${i%5===2?C.m:C.c}`));
  const esc=cE(k,'esc'), F=new Fono(esc), t1=G(k,'Con tu',620,C.b,'top:50%'), t2=I(k,'canción',760,C.m,'top:50%');
  const nt=[0,1,2,3,4,5,6,7].map(i=>cE(k,'',`<svg width="110" height="130" viewBox="0 0 44 52"><path d="${i%2?'M14 42V8l22-5v32':'M16 42V6c4 7 14 7 15 17'}" fill="none" stroke="${C.t}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="9" cy="43" rx="8" ry="6" fill="${i%2?C.c:C.m}" stroke="${C.t}" stroke-width="3.4"/>${i%2?`<ellipse cx="30" cy="36" rx="8" ry="6" fill="${C.c}" stroke="${C.t}" stroke-width="3.4"/>`:''}</svg>`,'position:absolute;left:50%;top:50%'));
  const pl=cE(k,'noti',`<svg width="96" height="96" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="${C.a}"/><path d="M19 15l15 9-15 9z" fill="#fff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg><div style="flex:1"><b>Tu tema</b><div style="height:14px;border-radius:9px;background:${C.c};margin-top:16px"><div style="height:14px;border-radius:9px;background:${C.a};width:0"></div></div></div>`,'width:720px;margin-left:0;left:50%;top:50%'), ba=pl.querySelector('div div div'), s1=cE(k,'st','Suena al abrirla',`top:50%;background:${C.m};color:${C.t};font-size:64px`);
  return f=>{ const g=f-160; cam(k,f,[160,168,176,184],14); F.clip('cine',56+g*2.35);
    const q=oB(inv(g,0,11),1.4); F.pon({s:lerp(.08,1.1+.07*mete(g),q)*latido(f,8,.03), y:330-g*.5, ry:lerp(60,16,q)-g*.3-mete(g)*14, rx:5, r:lerp(-30,-4,q)});
    ar.forEach((a,i)=>ponAro(a,oC(inv(g,i*8,i*8+26))*2300,0,330));
    bs.forEach((b,i)=>{ const h=220+520*Math.abs(Math.sin(i*1.7+Math.floor(g/4)*2.3))*Math.exp(-(g%4)/7)*latido(f,8,.5); b.style.height=h*oC(inv(g,1,8))+'px'; });
    nt.forEach((n,i)=>{ const p=inv(g,4+i*4,30+i*4); X(n,{x:[-400,400,-330,350][i%4]*(i>3?1.08:1)+Math.sin(p*7+i)*40,y:lerp(560,-260-(i%4)*60,oC(p)),r:Math.sin(p*9+i)*18,s:oB(inv(g,4+i*4,11+i*4))*1.25,o:p>0?1:0}); });
    cae(t1,f,160,{y:-650,x:-150,r:-3,de:2.2}); cae(t2,f,168,{y:-485,x:60,r:-5,de:1.9});
    { const p=res(inv(f,174,188),2.2,8); X(pl,{y:470+(1-p)*500,x:-20,r:-3+(1-p)*9,s:lerp(.6,1,p)*latido(f,16,.02),o:inv(f,174,176)}); ba.style.width=clamp(8+(f-176)*1.9,0,100)+'%'; } pega(s1,f,184,{x:170,y:320,r:6}); }; });

/* ═══ 5 · tus fotos, en rollo (208–256) ═══ */
toma(208,256,C.m,e=>{ const k=cE(e,'capa'); k.style.overflow='visible';
  const fs=['foto8','foto13','foto2','foto10','foto7','foto12','foto4','foto11','foto9','foto14','foto1','foto3'];
  const mk=(o)=>cE(k,'tira',[...fs.slice(o),...fs.slice(0,o),...fs.slice(o),...fs.slice(0,o)].map(x=>`<div class="foto"><img src="${PIA}${x}.webp"></div>`).join(''),'top:50%');
  const a=mk(0), b=mk(5); const esc=cE(k,'esc'), F=new Fono(esc); const c=mk(3); const t1=G(k,'Tus fotos',800,C.t,'top:50%'), t2=I(k,'de cine',470,C.a,'top:50%');
  const s1=cE(k,'st','De chiquita a hoy',`top:50%;background:${C.a};color:${C.b};font-size:66px`);
  return f=>{ const g=f-208; cam(k,f,[208,216,232],14); const v=g*23+900*(1-oC(inv(g,0,9)));
    a.style.transform=`translate(${-2300+v}px,-560px) rotate(-7deg)`; b.style.transform=`translate(${-700-v}px,170px) rotate(6deg)`; c.style.transform=`translate(${-2600+v*1.25}px,640px) rotate(-5deg) scale(1.12)`;
    F.clip('rollo',12+g*2); const q=oC(inv(g,0,10)); F.pon({x:lerp(-1500,0,q),y:330,s:(1.04+.12*mete(g))*latido(f,16,.03),ry:lerp(-60,14,q)-g*.25-mete(g)*16,rx:4,r:lerp(-20,4,q)});
    cae(t1,f,208,{y:-660,r:-3,de:2.1}); cae(t2,f,216,{y:-505,x:170,r:-5,de:1.8}); pega(s1,f,232,{x:-190,y:-330,r:-5}); }; });

/* ═══ 6 · animada a tu medida: el contador y el estallido (256–336) ═══ */
toma(256,336,'#1B2A5C',e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const bg=cE(k,'capa','',`background:${C.c}`), a1=aro(k,C.b,80), a2=aro(k,C.a,120), con=papel(k,90,[C.a,C.b,C.m,C.t]), esc=cE(k,'esc'), F=new Fono(esc), con2=papel(k,26,[C.a,C.b,C.m,C.t]), ry=rayas(k,C.b,16,.5);
  const t1=G(k,'Diseñada',820,C.b,'top:50%'), t2=I(k,'a tu medida',860,C.t,'top:50%');
  const s1=cE(k,'st','Con tu nombre y tus colores',`top:50%;background:${C.t};color:${C.b};font-size:60px`);
  return f=>{ const g=f-256; cam(k,f,[256,264,272,280,288,288,288,312],g<32?9:15); const pum=41;
    if (g<32) F.clip('ocho',lerp(3,pum-1,inv(g,0,31.9))); else F.clip('ocho',pum+2+(g-32)*.88);
    const q=oE(inv(g,32,46)), tz=1.62+Math.min(g,32)*.012; F.pon({s:lerp(tz*(1+.03*Math.exp(-(g%8)/2.5)),1.06*latido(f,16,.04),q)*(1-iC(inv(g,73,80))*.1), y:lerp(330,330,q), ry:lerp(onda(f,2)*3,20-(g-32)*.72,q), rx:lerp(0,6,q), r:lerp(onda(f,3)*1.5,-5+(g-32)*.14,q), so:q});
    bg.style.clipPath=`circle(${oC(inv(g,31.5,40))*1500}px at 540px 1200px)`; ponAro(a1,oE(inv(g,32,54))*1900,0,300); ponAro(a2,oE(inv(g,36,58))*1100,-330,560);
    cae(t1,f,256,{y:-690,r:-3,de:2.2}); t1.style.color=g<33?C.b:C.a; cae(t2,f,293,{y:-510,x:40,r:-4,de:2.2}); con(f,288,{y:220,v:1.7}); con2(f,288,{y:220,v:2.6}); ry(f,288,{y:300,t:1500}); pega(s1,f,312,{x:0,y:560,r:-5}); }; });

/* ═══ 7 · llegan sin perderse (336–384) ═══ */
const LLEGAR=[.3,.6];         // el botón "Cómo llegar"
const PIN=[.417,.40];          // dónde está el salón en la pantalla del celular
toma(336,384,C.b,e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const a1=aro(k,C.c,110), esc=cE(k,'esc'), F=new Fono(esc);
  const ma=cE(F.e,'','',`left:${14+572*PIN[0]}px;top:${14+1191*PIN[1]}px;width:2px;height:2px;transform:translateZ(26px)`);
  const pin=cE(k,'',`<svg width="250" height="330" viewBox="0 0 100 132"><path d="M50 128C24 92 6 74 6 48a44 44 0 1 1 88 0c0 26-18 44-44 80z" fill="${C.a}" stroke="${C.t}" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="47" r="19" fill="${C.m}" stroke="${C.t}" stroke-width="5"/></svg>`,'position:absolute;left:50%;top:50%'), som=cE(k,'','','position:absolute;left:50%;top:50%;width:150px;height:44px;border-radius:50%;background:rgba(12,26,51,.45);filter:blur(9px)');
  const t1=G(k,'Llegan',640,C.t,'top:50%'), t2=I(k,'sin perderse',900,C.a,'top:50%'), ry=rayas(k,C.a,10,.5);
  const d=dedo(F.e), s1=cE(k,'st','Abre directo en Maps',`top:50%;background:${C.m};color:${C.t};font-size:62px`);
  return f=>{ const g=f-336; cam(k,f,[336,352,368],15); ponAro(a1,oE(inv(g,0,20))*1500,-300,420);
    F.clip('mapa',28+g*1.6); const q=oC(inv(g,0,12)); F.pon({s:1.26,x:30,y:lerp(1500,300,q),ry:lerp(-20,-9,q)+g*.08,rx:lerp(70,45,q)-g*.12-mete(g)*14,r:lerp(-60,-23,q)+g*.1+mete(g)*9});
    const c=inv(g,8,16), b=g>16?Math.abs(Math.cos((g-16)*.36))*Math.exp(-(g-16)/6)*90*(g>16?1:0)*inv(g,17,20):0, py=lerp(-1500,0,iC(c))-b, ap=g>16?Math.exp(-(g-16)/2.2)*.3:0;
    const b0=ma.getBoundingClientRect(), k0=k.getBoundingClientRect(), PX=b0.left-540, PY=b0.top-960; X(pin,{x:PX,y:PY+py,cy:'-100%',sx:1+ap,sy:1-ap,o:g<8?0:1,s:1.1}); X(som,{x:PX+4,y:PY,s:lerp(.3,1,c),o:g<8?0:c*.9}); ry(f,352,{x:PX,y:PY,t:620});
    cae(t1,f,336,{y:-660,x:-150,r:-3,de:2.2}); cae(t2,f,344,{y:-505,r:-4,de:1.9}); d(f,364,LLEGAR[0],LLEGAR[1]); pega(s1,f,368,{x:140,y:-312,r:4}); }; });

/* ═══ 8 · dress code, trivia, playlist, alias: 48 cuadros cada uno (384–576) ═══ */
[[384,C.c,'Dress code','bien claro',C.t,C.a,'dress',f=>26+21*oC(inv(f,0,34)),-12,-30,['Chau “¿qué me pongo?”',C.t,C.b,105,-352,4,24]],
 [432,C.a,'Trivia','para jugar',C.b,C.m,'trivia',f=>(N.trivia?N.trivia.toques[0].t*30:12)-12+f*1.05,13,-60,['¿Quién te conoce más?',C.c,C.t,-150,-372,-4,32]],
 [480,C.m,'Playlist','entre todos',C.t,C.a,'musica',f=>f*1.0,-13,-60,['Cada uno pide su tema',C.a,C.b,140,-372,4,32]],
 [528,C.t,'Tu alias','copiado',C.b,C.c,'regalo',f=>(N.regalo?N.regalo.marcas.copiar*30:12)-12+f*1.0,12,-60,['Listo para el regalo',C.c,C.t,-170,-372,-4,32]]
].forEach(([a,bg,p,q2,c1,c2,cl,mapa,ry0,dy,se],i)=>toma(a,a+48,bg,e=>{ const k=cE(e,'capa'); k.style.overflow='visible';
  const ar=aro(k,[C.b,'#2C5C96',C.c,C.a][i],100), a2=aro(k,[C.a,C.m,C.b,C.c][i],44), esc=cE(k,'esc'), F=new Fono(esc), t1=G(k,p,i===1?600:840,c1,'top:50%'), t2=I(k,q2,i===2?620:580,c2,'top:50%'), d=dedo(F.e), ex=cE(k,'','','position:absolute;left:50%;top:50%'), s1=cE(k,'st',se[0],`top:50%;background:${se[1]};color:${se[2]};font-size:62px`);
  if (i===1) ex.innerHTML=`<svg width="260" height="260" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="${C.m}" stroke="${C.t}" stroke-width="5"/><path d="M29 52l15 15 28-33" fill="none" stroke="${C.t}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (i===3) ex.innerHTML=`<div class="st" style="position:static;background:${C.m};color:${C.t};font-size:66px">¡Copiado!</div>`;
  const ryy=rayas(k,i===1?C.m:C.b,10);
  return f=>{ const g=f-a, s=i%2?1:-1, m=mete(g,22,36); cam(k,f,[a,a+8,a+se[6]],15); F.clip(cl,mapa(g)); const v=oC(inv(g,0,7));
    F.pon({s:1.28+g*.0015+m*.07,x:lerp(s*900,0,v),y:470+dy,ry:lerp(s*70,ry0,v)-g*s*.12-m*ry0*1.7,rx:4,r:lerp(s*24,-s*3,v)+m*s*4}); ponAro(ar,oE(inv(g,0,14))*1500+g*4,s*300,300); ponAro(a2,oE(inv(g,22,40))*1000,-s*420,560);
    cae(t1,f,a,{y:-700,x:i===1?-150:0,r:-3,de:1.8,d:5}); cae(t2,f,a+8,{y:-548,x:130,r:-5,de:1.8,d:5}); pega(s1,f,a+se[6],{x:se[3],y:se[4],r:se[5]});
    if (i===1||i===3){ const T=(N[cl]||{toques:[{x:.5,y:.5}]}).toques[0]; d(f,a+12,T.x,T.y); pega(ex,f,a+16,{x:i===1?330:240,y:i===1?210:480,r:i===1?10:-8}); ryy(f,a+16,{x:i===1?330:240,y:i===1?210:480,t:520}); } }; }));

/* ═══ 9 · confirman en un toque (576–656) ═══ */
toma(576,656,C.b,e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const a1=aro(k,C.m,130), a2=aro(k,C.c,70), esc=cE(k,'esc'), F=new Fono(esc), d1=dedo(F.e), d2=dedo(F.e), con=papel(k,40,[C.a,C.c,C.m,C.t]);
  const t1=G(k,'Confirman',900,C.t,'top:50%'), t2=I(k,'en un toque',760,C.a,'top:50%'), s1=cE(k,'st','Sin perseguir a nadie',`top:50%;background:${C.m};color:${C.t};font-size:62px;z-index:3`);
  const ns=[['Sofi Ramos','¡Ahí voy!','Viene'],['Familia Gómez','Vamos los cuatro','Son 4'],['Tomi y Juli','De una, contá con nosotros','Son 2'],['La abuela Marta','Llego primera','Viene']].map(n=>cE(k,'noti',`<img src="${LOG}icono-app.svg" style="border-radius:22px"><div><b>${n[0]}</b><span>${n[1]}</span></div><i>${n[2]}</i>`,'left:0;margin-left:0'));
  return f=>{ const g=f-576, M=(N.confirmar||{marcas:{nombre:1,voy:1.3,enviar:2.5,gracias:2.7},toques:[{x:.3,y:.4},{x:.5,y:.7}]}); cam(k,f,[576,592,608,616,624,632,640],10); ponAro(a1,oE(inv(g,0,20))*1300,380,500); ponAro(a2,oE(inv(g,3,24))*800,-420,20);
    const m=M.marcas; F.clip('confirmar', g<13?lerp(4,m.voy*30-2,g/13):g<24?m.voy*30-2+(g-13)*.8:g<32?lerp(m.voy*30+18,m.enviar*30-1,oC((g-24)/8)):m.gracias*30+6+(g-32)*.8);
    const q=oB(inv(g,0,10),1.3); F.pon({s:1.2+(g<32?g*.004:.12),x:lerp(1400,0,q),y:450,ry:lerp(70,-9,q)+g*.28,rx:4,r:lerp(26,2,q)-g*.05});
    d1(f,592,M.toques[0].x,M.toques[0].y); d2(f,607,M.toques[1].x,M.toques[1].y); cae(t1,f,576,{y:-705,r:-3,de:2.1}); cae(t2,f,584,{y:-548,x:60,r:-4,de:1.9}); con(f,608,{y:420,v:1.2}); pega(s1,f,640,{x:-60,y:-330,r:-5});
    ns.forEach((n,i)=>{ const f1=608+i*8; if (f<f1){ X(n,{o:0}); return; } const p=res(inv(f,f1,f1+13),2.2,8); let y=610; for (let j=i+1;j<4;j++) y-=oC(inv(f,608+j*8,608+j*8+6))*194; X(n,{x:540+(i%2?22:-22),y:960+y-90+(1-p)*420,r:(i%2?1.6:-1.6)+(1-p)*8,s:lerp(.6,1.06,p),o:inv(f,f1,f1+2)}); }); }; });

/* ═══ 10 · y vos ves quién viene (656–704) ═══ */
toma(656,704,C.a,e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const a1=aro(k,'#2C5C96',130), esc=cE(k,'esc'), F=new Fono(esc), t1=G(k,'Y vos ves',820,C.b,'top:50%'), t2=I(k,'quién viene',800,C.m,'top:50%'), s1=cE(k,'st','Tu panel, en vivo',`top:50%;background:${C.m};color:${C.t};font-size:60px`), ry=rayas(k,C.c), s2=cE(k,'st','Mesas, menús y mensajes',`top:50%;background:${C.c};color:${C.t};font-size:60px`);
  return f=>{ const g=f-656; cam(k,f,[656,664,672,688],15); ponAro(a1,oE(inv(g,0,20))*1500,320,420); F.clip('panel',g<24?6+g*1.75:(N.panel?N.panel.marcas.mesas*30:82)+(g-24)*1.35); const q=oC(inv(g,0,10));
    F.pon({s:(1.2+.05*mete(g,20,30))*latido(f,16,.02),x:0,y:lerp(-1700,440,q),ry:lerp(-40,13,q)-g*.2-mete(g,20,30)*20,rx:lerp(-40,5,q),r:lerp(20,-3,q)}); cae(t1,f,656,{y:-705,r:-3,de:2.1}); cae(t2,f,664,{y:-548,x:50,r:-4,de:1.9}); pega(s1,f,672,{x:150,y:690,r:-6}); pega(s2,f,688,{x:-105,y:-345,r:-4}); ry(f,672,{x:150,y:690,t:760}); }; });

/* ═══ 11 · cada una, distinta (704–832): seis portadas en movimiento y la pared ═══ */
/* La primera lleva el título; las otras, el celular grande y solo.
   [grabación, fondo, letra, aro, desde qué cuadro, a qué paso] */
const OTRAS=[['p-luz','#E2A93C',C.t,'#F7D98A',17,1.75],['p-sophia15','#C3C9D2',C.t,C.b,52,2],['p-chiara15','#6B45B0',C.b,'#B79CEB',56,1.8],['p-malena15','#2E79C4',C.b,'#BFE0FA',66,1.9],['p-gonzalo50','#C8372D',C.b,'#F2A08F',126,2],['p-rebecca15','#1F52C9',C.b,'#C9D2E6',14,2.4]];
const PARED=['p-luz/0060','otras/juliayfranco-1','p-rebecca15/0070','p-chiara15/0084','otras/catalina15-1','p-sophia15/0084','otras/claraybruno-1','p-malena15/0096','p-gonzalo50/0152','otras/emiliadisco-1'];
toma(704,832,C.b,e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const a1=aro(k,C.b,150), a2=aro(k,C.b,60), esc=cE(k,'esc'), F=new Fono(esc);
  const par=cE(k,'esc'), grid=cE(par,'','','position:absolute;left:50%;top:50%;transform-style:preserve-3d');
  const ms=[...Array(25)].map((_,i)=>cE(grid,'tarj',`<img src="img/${PARED[((i%5)*2+Math.floor(i/5)*5+6)%10]}.jpg">`,`left:0;top:0;width:330px;height:687px;border:9px solid ${C.t};border-radius:52px`));
  const pl=cE(k,'','',`position:absolute;left:50%;top:50%;width:1300px;height:470px;background:${C.a};border:0`), t1=G(k,'Cada una',800,C.b,'top:50%'), t2=I(k,'distinta',640,C.b,'top:50%');
  return f=>{ const g=f-704, i=Math.min(5,Math.floor(g/16)), h=g-i*16, o=OTRAS[i]; cam(k,f,[704,712,720,736,752,768,784,800],14); const en=g>=96;
    e.style.background=en?C.a:o[1]; F.e.style.display=en?'none':''; par.style.visibility=en?'visible':'hidden'; pl.style.visibility='hidden';
    if (!en){ F.clip(o[0],o[4]+h*o[5]); const s=i%2?1:-1, v=oC(inv(h,0,6)); const S0=i?1.33:1.13; F.pon({s:lerp(S0+.24,S0,v)*latido(h+8,16,.03)+h*.002,y:i?55:335,ry:s*lerp(58,13,v)-h*s*1.1,rx:4,r:s*lerp(12,2,v)});
      a1.style.borderColor=a2.style.borderColor=o[3]; ponAro(a1,oE(inv(h,0,13))*1560,s*260,360); ponAro(a2,oE(inv(h,3,16))*760,-s*430,640); }
    else { ponAro(a1,0,0,0); ponAro(a2,0,0,0); const q=oE(inv(g,95.5,114)), z=lerp(1.75,.86,q)+(g-96)*.002; grid.style.transform=`translateY(${lerp(330,150,q)}px) rotateX(${lerp(0,30,q)}deg) rotateZ(${lerp(0,-17,q)}deg) scale(${z})`;
      ms.forEach((m,j)=>{ const cx=j%5-2, cy=Math.floor(j/5)-2; X(m,{x:cx*372,y:cy*730+(cx%2?1:-1)*(g-96)*5+(Math.abs(cx)%2?120:0)}); });
      pl.style.visibility='visible'; X(pl,{y:-590,r:-5,sx:oC(inv(g,96,102))}); }
    t1.style.color=en?C.b:o[2]; t2.style.color=en?C.m:o[2]; if (g>=16&&!en){ X(t1,{o:0}); X(t2,{o:0}); } else { cae(t1,f,en?800:704,{y:-670,r:-3,de:2.1}); cae(t2,f,en?808:712,{y:-515,x:100,r:-4,de:1.9}); } }; });

/* ═══ 12 · lista en 24 horas (832–864). El precio NO va: lo sacó el dueño ═══ */
toma(832,864,C.m,e=>{ const k=cE(e,'capa'); k.style.overflow='visible'; const a=aro(k,C.c,120), con=papel(k,40,[C.a,C.c,C.b,C.t]), t1=G(k,'Lista en',620,C.t,'top:50%'), t2=G(k,'24',900,C.a,'top:50%;font-variant-numeric:tabular-nums'), t3=I(k,'horas',620,C.t,'top:50%'), ry=rayas(k,C.a,16,.7);
  return f=>{ cam(k,f,[832,840,848,856],20); ponAro(a,oE(inv(f,832,846))*1450+(f-832)*5,0,-40); cae(t1,f,832,{y:-550,x:-130,r:-4,de:2,d:5});
    t2.textContent=String(Math.round(lerp(1,24,oC(inv(f,837,855))))).padStart(2,'0'); cae(t2,f,840,{y:-70,r:-4,de:2.4,d:5}); cae(t3,f,848,{y:310,x:150,r:-6,de:1.8,d:5}); ry(f,855,{y:-40,t:1400}); con(f,855,{y:-40,v:1.5}); }; });

/* ═══ 13 · el cierre (864–992) ═══ */
toma(864,992,C.a,e=>{ const k=cE(e,'capa'); k.style.overflow='visible';
  const pun=cE(k,'','',`position:absolute;left:50%;top:50%;border-radius:50%;background:${C.m}`), bl=cE(k,'','',`position:absolute;left:50%;top:50%;border-radius:50%;background:${C.b}`);
  const a1=aro(k,C.c,120), a2=aro(k,C.m,80), con=papel(k,60,[C.a,C.c,C.m,C.t]), logo=cE(k,'',`<img src="${LOG}logo-azul.svg" style="width:700px;display:block">`,'position:absolute;left:50%;top:50%'), ry=rayas(k,C.a,16,.75);
  const t0=G(k,'¿Querés',680,C.t,'top:50%'), t9=I(k,'la tuya?',660,C.a,'top:50%');
  const bt=cE(k,'',`<div style="display:flex;align-items:center;gap:34px;background:${C.a};color:#fff;border-radius:999px;padding:30px 32px 30px 78px;font:700 92px/1 'Hanken Grotesk';white-space:nowrap">Escribinos<span style="width:136px;height:136px;border-radius:50%;background:#fff;display:grid;place-items:center"><svg width="62" height="62" viewBox="0 0 24 24" fill="none" stroke="${C.a}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18L18 6M8 6h10v10"/></svg></span></div>`,'position:absolute;left:50%;top:50%');
  const wa=cE(k,'h','WhatsApp 341 250-6451',`top:50%;color:${C.t};font-size:62px`), we=cE(k,'h','clicketerno.com.ar',`top:50%;color:${C.g};font-size:50px;font-weight:500`);
  const mas=cE(k,'',`<img src="${MAS}sobre-festejo.svg" style="width:330px;display:block">`,'position:absolute;left:50%;top:50%'), d=dedo(k), s0=0;
  const s=[['Lista en 24 h',C.m,C.t,-300,-760,-6],['Hecha a tu medida',C.t,C.b,212,-800,4]].map(q=>[cE(k,'st',q[0],`top:50%;background:${q[1]};color:${q[2]};font-size:54px`),q]);
  const esc=cE(k,'esc'), F=new Fono(esc);
  const cir=(e2,t)=>{ e2.style.width=e2.style.height=t+'px'; e2.style.margin=`${-t/2}px 0 0 ${-t/2}px`; };
  return f=>{ const g=f-864; cam(k,f,[872,880,896,928],16); cir(pun,g<6?lerp(0,150,oB(g/6,3)):150+iC(inv(g,6,11))*2500); cir(bl,iC(inv(g,8,14))*2900);
    ponAro(a1,oE(inv(g,15,40))*1500,430,760); ponAro(a2,oE(inv(g,19,44))*900,-520,-560);
    const u=io(inv(g,30,38)); if (g<12) X(logo,{o:0}); else { const v=inv(g,12,18), q=g-18, t=q>0?Math.exp(-q/3)*Math.cos(q)*.05:0; X(logo,{s:lerp(lerp(2.2,1.12,oC(v))-t,.66,u),y:lerp(-40,-520,u),o:inv(g,12,13.5)}); }
    ry(f,880,{y:-40,t:1500}); con(f,880,{y:-60,v:1.6}); s.forEach(([n,p],i)=>pega(n,f,944+i*8,{x:p[3],y:p[4]+30,r:p[5]}));
    cae(t0,f,896,{y:-215,x:-115,r:-3,de:1.9}); cae(t9,f,904,{y:-62,x:130,r:-4,de:1.8});
    const ap=f>=928?Math.exp(-(f-928)/2.4)*.1:0, b=912; if (f<b) X(bt,{o:0}); else { const v=res(inv(f,b,b+14),2.2,8); X(bt,{y:158+(1-v)*200,s:lerp(.5,1,v)*(1-ap)*(f>938?latido(f,16,.035):1),o:inv(f,b,b+2)}); }
    if (f<b+10) d(-99,0,0,0); d(f,928,.79,.96); sube(wa,f,932,{y:325}); sube(we,f,936,{y:400});
    const fq=res(inv(f,912,928),2,8); F.e.style.display=f<912?'none':''; if (f>=912){ F.clip('cine',50+(f-912)*1.35); F.pon({x:-235,y:1085+(1-fq)*900+Math.sin(f*.09)*8,s:.86*latido(f,16,.02),ry:17-Math.sin(f*.05)*5,rx:6,r:-9}); }
    const mj=f>=916?Math.abs(Math.sin((f-916)/16*Math.PI))*34:0; const mv=res(inv(f,916,930),2,8); X(mas,{x:300,y:705+(1-mv)*700-mj,s:1.12,r:onda(f,8)*3,o:f<916?0:1,sy:1-(mj<4?.05:0)}); }; });

/* ── destellos de un par de cuadros, solo en los golpes grandes (menos de
   tres por segundo, por la gente sensible a los flashes) ── */
const FLASH=[[32,.0],[64,.55],[288,.8],[608,.25],[880,.35]];

window.pintar = async (f) => { pend=[]; for (const t of TOMAS){ const va=f>=t.a&&f<t.b; t.e.style.visibility=va?'visible':'hidden'; t.e.style.display=va?'':'none'; if (va){ INI=t.a; t.fn(f); } }
  let fl=0; for (const [a,v] of FLASH) if (f>=a&&f<a+5) fl=Math.max(fl,v*(1-(f-a)/5)); document.getElementById('flash').style.opacity=fl;
  await Promise.all(pend); };
(async()=>{ await document.fonts.load('800 80px "Bricolage Grotesque"'); await document.fonts.load('italic 80px "Instrument Serif"'); await document.fonts.load('700 80px "Hanken Grotesk"'); await document.fonts.load('500 80px "Hanken Grotesk"'); await document.fonts.ready;
  document.querySelectorAll('[data-w]').forEach(e=>{ e.style.fontSize='100px'; e.style.fontSize=(100*+e.dataset.w/e.getBoundingClientRect().width).toFixed(1)+'px'; });
  await Promise.all([...document.images].map(i=>i.decode().catch(()=>{ throw new Error('no cargó '+i.src); })));
  window.__listo=true; })().catch(e=>{ window.__error=e.message; });
window.__total=TOTAL; window.__fps=FPS;
