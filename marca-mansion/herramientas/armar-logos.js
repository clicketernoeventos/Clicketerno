// node armar-logos.js <glifos.json> <carpeta salida>
// Arma los logos de La Mansión del Rey en SVG (letras ya pasadas a trazos).
const fs=require('fs'),path=require('path');
const G=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),OUT=process.argv[3];
const C={noche:'#0F0D0C',crema:'#FFEEDB',oro:'#C9A35E',terciopelo:'#5E1A2A'};
const r=n=>Math.round(n*10)/10;
let uid=0;
const svg=(x,y,w,h,body,bg)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r(x)} ${r(y)} ${r(w)} ${r(h)}">${bg?`<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="${bg}"/>`:''}${body}</svg>`;
// ── el portal coronado: la puerta en arco de la mansión, la corona en su cabeza
//    y el brillo adentro (la que entra). Caja 1000×1000, centro x=500.
const estrella=(cx,cy,R,k=.2)=>{const a=R*k;return `M${cx} ${cy-R}C${cx+a*.3} ${cy-a*1.2} ${cx+a*1.2} ${cy-a*.3} ${cx+R} ${cy}C${cx+a*1.2} ${cy+a*.3} ${cx+a*.3} ${cy+a*1.2} ${cx} ${cy+R}C${cx-a*.3} ${cy+a*1.2} ${cx-a*1.2} ${cy+a*.3} ${cx-R} ${cy}C${cx-a*1.2} ${cy-a*.3} ${cx-a*.3} ${cy-a*1.2} ${cx} ${cy-R}Z`;};
const arco=(x0,x1,yb,rr)=>{const cy=yb-0; const m=(x0+x1)/2, R=(x1-x0)/2;return `M${x0} ${yb}V${rr}A${R} ${R} 0 0 1 ${x1} ${rr}V${yb}`;};
function portal(o={}){
  const {letra=C.crema,brillo=C.oro,simple=false}=o, id='m'+(uid++);
  const R=200, cyA=440, yb=850;           // arco: x 300..700, centro de la curva y=440
  const st=simple?58:44;
  let b='';
  // corona: tres puntas con perla; la base se recorta con la curva del arco
  const Rc=R-st/2, yk=r(cyA-Math.sqrt(Rc*Rc-170*170));  // la base apoya en el medio del arco: sin costura
  const crown=`M330 ${yk}L316 150L418 238L500 92L582 238L684 150L670 ${yk}A${Rc} ${Rc} 0 0 0 330 ${yk}Z`;
  b+=`<mask id="${id}"><rect width="1000" height="1000" fill="#fff"/><path d="M${300+st/2} ${yb}V${cyA}A${R-st/2} ${R-st/2} 0 0 1 ${700-st/2} ${cyA}V${yb}Z" fill="#000"/></mask>`;
  b+=`<path d="${crown}" fill="${letra}" mask="url(#${id})"/>`;
  [[318,150],[500,92],[682,150]].forEach(([x,y])=>b+=`<circle cx="${x}" cy="${y-(simple?24:20)}" r="${simple?30:24}" fill="${letra}"/>`);
  // la puerta: arco grueso y, adentro, el filete fino (el contraste de la Bodoni)
  b+=`<path d="${arco(300+st/2,700-st/2,yb,cyA)}" fill="none" stroke="${letra}" stroke-width="${st}"/>`;
  if(!simple) b+=`<path d="${arco(352,648,yb,cyA)}" fill="none" stroke="${letra}" stroke-width="9"/>`;
  // el escalón
  b+=`<rect x="236" y="${yb}" width="528" height="${simple?48:40}" fill="${letra}"/>`;
  if(!simple) b+=`<rect x="276" y="${yb+62}" width="448" height="9" fill="${letra}"/>`;
  // el brillo
  b+=`<path d="${estrella(500,simple?600:590,simple?120:104,.16)}" fill="${brillo}"/>`;
  return b;
}
// texto trazado: escala para que la altura de mayúscula sea h
const capH=1500;
function txt(k,x,yBase,h,fill,upmCap=capH){const g=G[k],s=h/upmCap;return {b:`<path transform="translate(${r(x-g.box[0]*s)} ${r(yBase)}) scale(${r(s*1e4)/1e4})" fill="${fill}" d="${g.d}"/>`,w:(g.box[2]-g.box[0])*s};}
function ancho(k,h,upmCap=capH){const g=G[k];return (g.box[2]-g.box[0])*h/upmCap;}
// ── apilado: portal arriba, LA MANSIÓN, y "del Rey" en cursiva entre filetes
function apilado(letra,brillo,acento){
  const W=1500, hC=150, wLM=ancho('LA MANSIÓN',hC), x0=(W-wLM)/2;
  let b=`<g transform="translate(${(W-560)/2} 0) scale(.56)">${portal({letra,brillo})}</g>`;
  const y1=560+hC+40;
  b+=txt('LA MANSIÓN',x0,y1,hC,letra).b;
  const hR=120, wR=ancho('del Rey',hR), yR=y1+70+hR*1.0;
  b+=txt('del Rey',(W-wR)/2,yR,hR,acento).b;
  const fy=yR-hR*.36, gap=44;
  b+=`<rect x="${r(x0)}" y="${r(fy)}" width="${r((W-wR)/2-gap-x0)}" height="5" fill="${acento}"/>`;
  b+=`<rect x="${r((W+wR)/2+gap)}" y="${r(fy)}" width="${r((W-wR)/2-gap-x0)}" height="5" fill="${acento}"/>`;
  return {b,x:x0-40,y:-10,w:wLM+80,h:yR+hR*.42+40};
}
// ── horizontal: portal a la izquierda, LA MANSIÓN / del Rey a la derecha
function horizontal(letra,brillo,acento){
  const hC=150, xT=600, sc=.62;
  let b=`<g transform="translate(-90 0) scale(${sc})">${portal({letra,brillo})}</g>`;
  const y1=330; b+=txt('LA MANSIÓN',xT,y1,hC,letra).b;
  const hR=120, yR=y1+60+hR; b+=txt('del Rey',xT+4,yR,hR,acento).b;
  const wLM=ancho('LA MANSIÓN',hC);
  b+=`<rect x="${xT-70}" y="70" width="5" height="460" fill="${acento}"/>`;
  return {b,x:0,y:20,w:xT+wLM+40,h:600};
}
function escribir(n,s){fs.writeFileSync(path.join(OUT,n+'.svg'),s);}
const versiones={
  'logo-crema':[C.crema,C.oro,C.oro,null],
  'logo-noche':[C.noche,C.oro,C.terciopelo,null],
  'logo-sobre-noche':[C.crema,C.oro,C.oro,C.noche],
  'logo-sobre-crema':[C.noche,C.oro,C.terciopelo,C.crema],
  'logo-una-tinta':[C.noche,C.noche,C.noche,null],
};
for(const [n,[l,bri,ac,bg]] of Object.entries(versiones)){const a=apilado(l,bri,ac);escribir(n,svg(a.x,a.y,a.w,a.h,a.b,bg));}
for(const [n,[l,bri,ac]] of Object.entries({'horizontal-crema':[C.crema,C.oro,C.oro],'horizontal-noche':[C.noche,C.oro,C.terciopelo]})){const a=horizontal(l,bri,ac);escribir(n,svg(a.x,a.y,a.w,a.h,a.b));}
escribir('isotipo-crema',svg(150,20,700,940,portal({letra:C.crema,brillo:C.oro})));
escribir('isotipo-noche',svg(150,20,700,940,portal({letra:C.noche,brillo:C.oro})));
escribir('icono-app',svg(0,0,1000,1000,`<rect width="1000" height="1000" fill="${C.noche}"/><g transform="translate(115 95) scale(.77)">${portal({letra:C.crema,brillo:C.oro,simple:true})}</g>`));
escribir('favicon',svg(150,20,700,940,portal({letra:C.noche,brillo:C.noche,simple:true})));
console.log('listo',fs.readdirSync(OUT).length);
