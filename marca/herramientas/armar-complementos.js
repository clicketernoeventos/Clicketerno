// node tools/armar-complementos.js <glifos.json> <glifos-sueltos.json> <carpeta logos> <carpeta mascota>
const fs=require('fs'),path=require('path');
const G=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),L=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const OL=process.argv[4],OM=process.argv[5];
const C={azul:'#1F4A8A',tinta:'#0C1A33',cel:'#A8C8EA',amb:'#F7EFC6',blanco:'#FFFFFF',celc:'#E3ECF6'};
const r=n=>Math.round(n*100)/100;
const svg=(vb,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;
const put=(d,n,s)=>fs.writeFileSync(path.join(d,n),s);
const punto=(cx,base,d,letra,sello)=>{const st=.27*d;return `<circle cx="${r(cx)}" cy="${r(base-d/2)}" r="${r(d/2-st/2)}" fill="${sello}" stroke="${letra}" stroke-width="${r(st)}"/>`;};
const estrella=(x,y,s,fill,stroke,sw=0)=>`<path transform="translate(${r(x)} ${r(y)}) scale(${r(s)})" d="M0-10L2.6-2.6 10 0 2.6 2.6 0 10-2.6 2.6-10 0-2.6-2.6Z" fill="${fill}"${stroke?` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"`:''}/>`;
// sobre sin cara (para patrón y sello)
const sobreSimple=(x,y,s,rot=0,papel=C.blanco,linea=C.tinta)=>`<g transform="translate(${r(x)} ${r(y)}) rotate(${rot}) scale(${r(s)})"><rect x="-33" y="-23" width="66" height="46" rx="6" fill="${papel}" stroke="${linea}" stroke-width="4" stroke-linejoin="round"/><path d="M-31-21L0 4 31-21" fill="none" stroke="${linea}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="0" cy="4" r="7" fill="${C.amb}" stroke="${linea}" stroke-width="3.5"/></g>`;

// ── 1. Monograma CE● ──
function monograma(letra,sello,fondo){
  const d=.34*660, xE=439-10+336, cx=xE+59+d/2, wInk=cx+d/2-17, s=640/wInk;
  const tx=(1000-wInk*s)/2-17*s, ty=500+(660*s)/2;
  let b=fondo?`<rect width="1000" height="1000" rx="224" fill="${fondo}"/>`:'';
  b+=`<g transform="translate(${r(tx)} ${r(ty)}) scale(${r(s*1e4)/1e4})"><path fill="${letra}" d="${G.CE.d}"/>${punto(cx,0,d,letra,sello)}</g>`;
  return svg('0 0 1000 1000',b);
}
put(OL,'monograma-azul.svg',monograma(C.azul,C.amb));
put(OL,'monograma-fondo-azul.svg',monograma(C.blanco,C.amb,C.azul));
put(OL,'monograma-tinta.svg',monograma(C.tinta,C.blanco));

// ── 2. Sello redondo con la frase alrededor ──
function sello(anillo,letra,centro,estr,conCara=true){
  const texto=['CLICK ETERNO','UN CLICK, PARA TODA LA VIDA'];
  const rb=372, starW=70, gapS=34, circ=2*Math.PI*rb;
  const adv=t=>[...t].reduce((a,ch)=>a+(L[ch]?L[ch].w:300),0);
  const tot=texto.reduce((a,t)=>a+adv(t),0), track=18;
  const nch=texto.reduce((a,t)=>a+t.length,0);
  const s=(circ-texto.length*(starW+2*gapS))/(tot+track*nch);
  let b=`<circle cx="500" cy="500" r="490" fill="${anillo}"/><circle cx="500" cy="500" r="330" fill="${centro}"/>`;
  b+=`<circle cx="500" cy="500" r="472" fill="none" stroke="${letra}" stroke-width="4" opacity=".35"/>`;
  let ang=0; const deg=l=>l/rb*180/Math.PI;
  for(const t of texto){
    ang+=deg(gapS+starW/2); b+=`<g transform="rotate(${r(ang)} 500 500)">${estrella(500,500-rb-660*s/2,starW/20,estr)}</g>`; ang+=deg(starW/2+gapS);
    for(const ch of t){ const g=L[ch]||{d:'',w:300}; const w=g.w*s; ang+=deg(w/2);
      if(g.d) b+=`<g transform="rotate(${r(ang)} 500 500)"><path transform="translate(${r(500-w/2)} ${500-rb}) scale(${r(s*1e4)/1e4})" fill="${letra}" d="${g.d}"/></g>`;
      ang+=deg(w/2+track*s); }
  }
  // el sobre en el centro
  b+=`<g transform="translate(500 500) scale(.56) translate(-500 -520)">${sobreCara(conCara)}</g>`;
  return svg('0 0 1000 1000',b);
}
function sobreCara(cara){
  let b=`<rect x="170" y="290" width="660" height="460" rx="56" fill="#fff" stroke="${C.tinta}" stroke-width="34" stroke-linejoin="round"/><path d="M186 306 L500 556 L814 306" fill="none" stroke="${C.tinta}" stroke-width="34" stroke-linejoin="round" stroke-linecap="round"/><circle cx="500" cy="556" r="66" fill="${C.amb}" stroke="${C.tinta}" stroke-width="34"/>`;
  if(cara) b+=`<circle cx="372" cy="626" r="20" fill="${C.tinta}"/><circle cx="628" cy="626" r="20" fill="${C.tinta}"/><path d="M458 674 q42 32 84 0" fill="none" stroke="${C.tinta}" stroke-width="27" stroke-linecap="round"/><circle cx="318" cy="664" r="26" fill="${C.cel}"/><circle cx="682" cy="664" r="26" fill="${C.cel}"/>`;
  return b;
}
put(OL,'sello-azul.svg',sello(C.azul,C.blanco,C.blanco,C.amb));
put(OL,'sello-celeste.svg',sello(C.cel,C.tinta,C.blanco,C.azul));

// ── 3. El punto-sello solo ──
put(OL,'punto-sello.svg',svg('0 0 100 100',punto(50,92,84,C.azul,C.amb)));

// ── 4. Patrón (baldosa que se repite sin cortes) ──
function patron(fondo){
  let x=20261205; const rnd=()=>(x=x*16807%2147483647)/2147483647;
  let b=`<rect width="600" height="600" fill="${fondo}"/>`; const tipos=['sobre','punto','estrella','aro','sobre','estrella'];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const cx=75+150*j+(rnd()-.5)*40, cy=75+150*i+(rnd()-.5)*40, t=tipos[(i*4+j+i)%tipos.length], rot=(rnd()-.5)*30;
    if(t==='sobre') b+=sobreSimple(cx,cy,.9,rot);
    if(t==='punto') b+=punto(cx,cy+18,36,C.azul,C.amb);
    if(t==='estrella') b+=estrella(cx,cy,2.1,C.amb,C.tinta,1.6);
    if(t==='aro') b+=`<circle cx="${r(cx)}" cy="${r(cy)}" r="20" fill="none" stroke="${C.cel}" stroke-width="10"/>`;
  }
  return svg('0 0 600 600',b);
}
put(OL,'patron-blanco.svg',patron(C.blanco));
put(OL,'patron-celeste.svg',patron(C.celc));

// ── 5. La mascota: el sobre con cara, en poses ──
const T=C.tinta;
const brazo=(d,hx,hy)=>`<path d="${d}" fill="none" stroke="${T}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${hx}" cy="${hy}" r="7" fill="#fff" stroke="${T}" stroke-width="3.5"/>`;
const corazon=(x,y,s,fill,stroke)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 6C-9 0-10-8-5-9.5-2.5-10.3-.8-8.6 0-7-.8-8.6 2.5-10.3 5-9.5 10-8 9 0 0 6Z" fill="${fill}"${stroke?` stroke="${stroke}" stroke-width="${2/s}" stroke-linejoin="round"`:''}/>`;
function cara(tipo){
  let o='';
  if(tipo==='guino') o=`<circle cx="74" cy="208" r="4.5" fill="${T}"/><path d="M119 209q7-7 14 0" fill="none" stroke="${T}" stroke-width="3.5" stroke-linecap="round"/>`;
  else if(tipo==='corazones') o=corazon(74,209,.75,C.azul)+corazon(126,209,.75,C.azul);
  else if(tipo==='sorpresa') o=`<circle cx="74" cy="207" r="5.5" fill="${T}"/><circle cx="126" cy="207" r="5.5" fill="${T}"/>`;
  else o=`<circle cx="74" cy="208" r="4.5" fill="${T}"/><circle cx="126" cy="208" r="4.5" fill="${T}"/>`;
  let m=`<path d="M90 218q10 8 20 0" fill="none" stroke="${T}" stroke-width="3.5" stroke-linecap="round"/>`;
  if(tipo==='abierta') m=`<path d="M88 215q12 16 24 0z" fill="${T}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/><path d="M95 223q5 3 10 0" fill="none" stroke="#E98F8F" stroke-width="3" stroke-linecap="round"/>`;
  if(tipo==='sorpresa') m=`<ellipse cx="100" cy="221" rx="5" ry="6" fill="${T}"/>`;
  return o+m+`<circle cx="64" cy="217" r="6.5" fill="${C.cel}"/><circle cx="136" cy="217" r="6.5" fill="${C.cel}"/>`;
}
function mascota(pose){
  let antes='',brazos='',extra='',tipoCara='feliz';
  const piernas=`<path d="M78 230v62M122 230v62" stroke="${T}" stroke-width="5" stroke-linecap="round"/><path d="M78 292h-20q-6 0-4 6h26zM122 292h20q6 0 4 6h-26z" fill="${C.azul}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>`;
  if(pose==='hola'){ brazos=brazo('M36 176Q18 196 24 222',24,226)+brazo('M164 172Q192 150 190 112',190,108);
    extra=`<path d="M203 98q9 7 7 19M212 88q14 11 10 28" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`; }
  if(pose==='festejo'){ tipoCara='abierta'; brazos=brazo('M36 170Q10 142 16 104',16,100)+brazo('M164 170Q190 142 184 104',184,100);
    const conf=[[40,60,C.cel,20],[70,30,C.amb,-30],[130,24,C.azul,15],[165,58,C.amb,40],[100,52,C.cel,-10],[18,40,C.azul,60],[190,30,C.cel,-50]];
    extra=conf.map(([x,y,c,a])=>`<rect x="${x-5}" y="${y-3}" width="10" height="6" rx="1.5" fill="${c}" stroke="${T}" stroke-width="2" transform="rotate(${a} ${x} ${y})"/>`).join('')+estrella(100,96,1.1,C.amb,T,1.5); }
  if(pose==='foto'){ tipoCara='guino'; brazos=brazo('M36 176Q18 196 24 222',24,226)+brazo('M164 180Q186 192 180 170',180,166);
    extra=`<g transform="rotate(-10 186 150)"><rect x="160" y="128" width="54" height="38" rx="7" fill="${C.azul}" stroke="${T}" stroke-width="4"/><rect x="168" y="122" width="14" height="8" rx="2" fill="${C.azul}" stroke="${T}" stroke-width="3"/><circle cx="189" cy="147" r="11" fill="${C.cel}" stroke="${T}" stroke-width="3.5"/><circle cx="189" cy="147" r="4" fill="${T}"/></g>`+estrella(222,112,1.3,C.amb,T,1.5); }
  if(pose==='envivo'){ brazos=brazo('M36 176Q12 192 38 206',38,206)+brazo('M164 174Q192 168 190 146',190,142);
    extra=`<g transform="rotate(8 190 112)"><rect x="172" y="80" width="38" height="62" rx="7" fill="${T}"/><rect x="176" y="86" width="30" height="46" rx="3" fill="${C.cel}"/>${corazon(191,108,1.05,C.amb,T)}</g>`; }
  if(pose==='enamorado'){ tipoCara='corazones'; brazos=brazo('M36 178Q22 204 46 214',48,214)+brazo('M164 178Q178 204 154 214',152,214);
    extra=corazon(42,96,1.6,C.cel,T)+corazon(160,74,2.1,C.azul,T)+corazon(104,58,1.2,C.amb,T); }
  if(pose==='saludo-cartel'){ brazos=`<path d="M70 118V100M130 118V100M58 150l12-32M142 150l-12-32" stroke="${T}" stroke-width="4" stroke-linecap="round"/>`;
    extra=`<rect x="18" y="18" width="164" height="84" rx="10" fill="${C.amb}" stroke="${T}" stroke-width="4" transform="rotate(-3 100 60)"/>`+
      (()=>{const t='HOLA!';let w=0;for(const ch of t)w+=(L[ch]||{w:300}).w-10;const s=.075,x0=100-w*s/2;let x=0,o='';for(const ch of t){const g=L[ch];if(g&&g.d)o+=`<path transform="translate(${r(x0+x*s)} 84) scale(${s})" fill="${T}" d="${g.d}"/>`;x+=(g?g.w:300)-10;}return `<g transform="rotate(-3 100 60)">${o}</g>`;})(); }
  const cuerpo=`<rect x="34" y="136" width="132" height="96" rx="12" fill="#fff" stroke="${T}" stroke-width="4"/><path d="M36 140l64 50 64-50" fill="none" stroke="${T}" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="190" r="13" fill="${C.amb}" stroke="${T}" stroke-width="4"/>`;
  const sombra=`<ellipse cx="100" cy="300" rx="62" ry="6" fill="${T}" opacity=".08"/>`;
  return svg('-10 10 250 300',antes+sombra+piernas+cuerpo+cara(tipoCara)+brazos+extra);
}
for(const p of ['hola','festejo','foto','envivo','enamorado','saludo-cartel']) put(OM,`sobre-${p}.svg`,mascota(p));
console.log('listo');
