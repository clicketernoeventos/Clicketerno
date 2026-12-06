// node tools/armar-logos.js <glifos.json> <carpeta salida>
const fs=require('fs'),path=require('path');
const G=JSON.parse(fs.readFileSync(process.argv[2],'utf8')), OUT=process.argv[3];
const C={azul:'#1F4A8A',tinta:'#0C1A33',cel:'#A8C8EA',amb:'#F7EFC6',blanco:'#FFFFFF'};
const r=n=>Math.round(n*10)/10;
const svg=(w,h,body,bg)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(w)} ${r(h)}">${bg?`<rect width="100%" height="100%" fill="${bg}"/>`:''}${body}</svg>`;
// ── apilado: CLICK + punto-sello, del mismo ancho que ETERNO ──
// el punto es el sello del sobre: centro ámbar, aro del color de la letra
const S=2423/(1835+.09*660+.34*660), gap=95, D=.34*660*S;
const yC=671.36*S, yE=yC+12.24*S+gap+672.24;
function punto(cx,base,d,letra,sello){const st=.27*d;return `<circle cx="${r(cx)}" cy="${r(base-d/2)}" r="${r(d/2-st/2)}" fill="${sello}" stroke="${letra}" stroke-width="${r(st)}"/>`;}
function apilado(letra,sello,pad=0){
  const b=`<g transform="translate(${pad} ${pad})">`+
  `<path transform="translate(${r(-17.2*S)} ${r(yC)}) scale(${r(S*1e4)/1e4})" fill="${letra}" d="${G.CLICK.d}"/>`+
  punto(2423-D/2,yC,D,letra,sello)+
  `<path transform="translate(-22.4 ${r(yE)})" fill="${letra}" d="${G.ETERNO.d}"/></g>`;
  return {b,w:2423+2*pad,h:yE+12.24+2*pad};
}
// ── horizontal: CLICK. ETERNO en una línea ──
function horizontal(letra,sello,pad=0){
  const d=.34*660, g1=.09*660, xc=1852, xe=xc+g1+d+150;
  const b=`<g transform="translate(${pad} ${pad+672})">`+
  `<path transform="translate(-17.2 0)" fill="${letra}" d="${G.CLICK.d}"/>`+punto(xc-17.2+g1+d/2,0,d,letra,sello)+
  `<path transform="translate(${r(xe-22.4)} 0)" fill="${letra}" d="${G.ETERNO.d}"/></g>`;
  return {b,w:xe-22.4+2445-22.4+2*pad,h:684+2*pad};
}
// ── isotipo: el sobre con sello (cara opcional) ──
function sobre({fondo=null,papel=C.blanco,linea=C.tinta,sello=C.amb,cachete=C.cel,cara=true,trazo=34}={}){
  let b='';
  if(fondo) b+=`<rect width="1000" height="1000" rx="224" fill="${fondo}"/>`;
  b+=`<rect x="170" y="290" width="660" height="460" rx="56" fill="${papel}" stroke="${linea}" stroke-width="${trazo}" stroke-linejoin="round"/>`;
  b+=`<path d="M186 306 L500 556 L814 306" fill="none" stroke="${linea}" stroke-width="${trazo}" stroke-linejoin="round" stroke-linecap="round"/>`;
  b+=`<circle cx="500" cy="556" r="${cara?66:84}" fill="${sello}" stroke="${linea}" stroke-width="${trazo}"/>`;
  if(cara){
    b+=`<circle cx="372" cy="626" r="20" fill="${linea}"/><circle cx="628" cy="626" r="20" fill="${linea}"/>`;
    b+=`<path d="M458 674 q42 32 84 0" fill="none" stroke="${linea}" stroke-width="${trazo*.8}" stroke-linecap="round"/>`;
    b+=`<circle cx="318" cy="664" r="26" fill="${cachete}"/><circle cx="682" cy="664" r="26" fill="${cachete}"/>`;
  }
  return b;
}
// ── cartel: los dos carteles de la entrada de la web ──
function cartel(){
  const k=1.0, cw=2300, ch=1000;
  const card=(x,y,rot,fill,word,ww)=>{
    const sc=Math.min((cw-360)/ww,1.25);
    return `<g transform="translate(${x} ${y}) rotate(${rot} ${cw/2} ${ch/2})"><rect x="0" y="0" width="${cw}" height="${ch}" rx="110" fill="${fill}" stroke="${C.tinta}" stroke-width="44"/>`+
    `<path transform="translate(${r((cw-ww*sc)/2)} ${r(ch/2+330*sc)}) scale(${r(sc*1e3)/1e3})" fill="${C.tinta}" d="${G[word].d}"/></g>`;
  };
  const b=card(120,140,-3,C.cel,'CLICK',1835)+card(560,1180,3,C.amb,'ETERNO',2423);
  return {b,w:3000,h:2340};
}
// ── submarcas: MAYÚSCULA gruesa + cursiva ──
function submarca(caps,cur,letra=C.tinta,acento=C.azul){
  const wc=G[caps].w, sp=210;
  const b=`<g transform="translate(0 760)"><path fill="${letra}" d="${G[caps].d}"/><path transform="translate(${wc+sp} 0) scale(1.3)" fill="${acento}" d="${G[cur].d}"/></g>`;
  return {b,w:wc+sp+G[cur].w*1.3+10,h:880};
}
// ── con bajada ──
function bajada(letra,sello,tinta2){
  const a=apilado(letra,sello); const sc=a.w/(G.tag1.w+G.tag2.w*1.08), y=a.h+180+700*sc;
  const w1=G.tag1.w*sc, w2=G.tag2.w*sc*1.08, x0=0;
  const b=a.b+`<path transform="translate(${r(x0)} ${r(y)}) scale(${sc})" fill="${tinta2}" d="${G.tag1.d}"/>`+
    `<path transform="translate(${r(x0+w1)} ${r(y)}) scale(${r(sc*1.08*1e3)/1e3})" fill="${letra}" d="${G.tag2.d}"/>`;
  return {b,w:a.w,h:y+200*sc};
}
const files={};
const put=(n,s)=>{files[n]=s;fs.writeFileSync(path.join(OUT,n),s)};
let a;
a=apilado(C.azul,C.amb);  put('logo-azul.svg',svg(a.w,a.h,a.b));
a=apilado(C.tinta,C.amb); put('logo-tinta.svg',svg(a.w,a.h,a.b));
a=apilado(C.blanco,C.amb);put('logo-blanco.svg',svg(a.w,a.h,a.b));
a=apilado(C.tinta,C.blanco);put('logo-una-tinta.svg',svg(a.w,a.h,a.b));
a=apilado(C.blanco,C.amb,420);put('logo-sobre-azul.svg',svg(a.w,a.h,a.b,C.azul));
a=horizontal(C.azul,C.amb);put('horizontal-azul.svg',svg(a.w,a.h,a.b));
a=horizontal(C.blanco,C.amb);put('horizontal-blanco.svg',svg(a.w,a.h,a.b));
a=bajada(C.azul,C.amb,C.tinta);put('logo-con-bajada.svg',svg(a.w,a.h,a.b));
a=bajada(C.blanco,C.amb,'#D7E6F7');put('logo-con-bajada-blanco.svg',svg(a.w,a.h,a.b));
put('isotipo.svg',svg(1000,1000,sobre()));
put('icono-app.svg',svg(1000,1000,sobre({fondo:C.azul})));
put('favicon.svg',svg(1000,1000,sobre({fondo:C.azul,cara:false,trazo:56})));
a=cartel();put('logo-cartel.svg',svg(a.w,a.h,a.b));
a=submarca('INVITACIONES','digitales');put('sub-invitaciones.svg',svg(a.w,a.h,a.b));
a=submarca('MURO','en vivo');put('sub-muro.svg',svg(a.w,a.h,a.b));
a=submarca('ROLLO','eterno');put('sub-rollo.svg',svg(a.w,a.h,a.b));
console.log(Object.keys(files).map(k=>k+' '+files[k].length).join('\n'));
