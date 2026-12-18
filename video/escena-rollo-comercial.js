/* ═══════════════════════════════════════════════════════════════
   ROLLO ETERNO · el comercial · 1080x1920, 30 fps, 30 s, con música

   Para vender el rollo: la cámara descartable, en digital. Con la MARCA
   NUEVA (manual del 05/12/2026): blanco, azul que manda, celeste de
   relleno, ámbar de brillo, Bricolage 800 angosta, Instrument Serif
   cursiva en una o dos palabras, Hanken para leer.

   LO QUE SE VE ADENTRO DEL CELULAR ES LA DEMOSTRACIÓN DE VERDAD
   (/rollo?demo=1): la cámara del invitado, el cuarto oscuro del revelado
   y el álbum, grabados cuadro a cuadro por capturar-rollo.js. Las fotos
   de la pared son las de demo/, las mismas que ve quien prueba la
   demostración. Nada se dibuja de mentira.

   Qué promete (todo sale de lo que el rollo hace y de la web): fotos
   contadas, nadie ve nada hasta el revelado, revelado a la hora que
   elijas, todas las fotos para el que organiza. Sin precios: en la web
   es "Según tu fiesta".

   La rejilla es la música de musica-estado.py: 96 BPM, compás 2,5 s,
   doce compases = 30 s. Cada cambio cae en un compás o en una negra.

     0,0  portada: NADIE VE NADA HASTA EL revelado (una palabra por negra)
     2,5  el celular sube: cada invitado, su cámara
     5,0  fotos contadas (baja el contador, un destello por disparo)
     7,5  SE APAGAN LAS LUCES: el cuarto oscuro
    10,0  se prenden: el revelado
    12,5  el álbum: cada uno ve las suyas
    17,5  la pared de fotos: todas, para vos
    22,5  tres pasos sobre azul
    25,0  cierre: logo, ROLLO eterno, contacto
   ═══════════════════════════════════════════════════════════════ */
const W = 1080, H = 1920, DUR = 30, FPS = 30;
const NEGRA = 60 / 96, COMPAS = NEGRA * 4;

const BLANCO = '#FFFFFF', TINTA = '#0C1A33', AZUL = '#1F4A8A',
  CEL = '#A8C8EA', CEL_CLARO = '#E3ECF6', AMBAR = '#F7EFC6', GRIS = '#4A5B78';
const TIT = '"Bricolage Grotesque"', SERIF = '"Instrument Serif"', TXT = '"Hanken Grotesk"';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const inv = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const sale = x => 1 - Math.pow(1 - x, 3);
const sale5 = x => 1 - Math.pow(1 - x, 5);
const entra = x => x * x * x;
const suave = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const resorte = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(2, -9 * x) * Math.cos(x * Math.PI * 2.6);
const lerp = (a, b, k) => a + (b - a) * k;

let ctx; const IMG = {};
const TOQUES = () => window.__TOQUES || {a: {toques: [], cuadros: 1, marcas: {}}, b: {toques: [], cuadros: 1, marcas: {}}};

/* ── qué pedazo de cada grabación se ve en cada momento ──
   a = la cámara (7,3 s) · b = el cuarto oscuro y el álbum (23,6 s).
   Marcas de b (capturar-rollo.js): cuarto 1,65 · revelado 14,15 ·
   completo 16,4 · fin 23,6. */
const TRAMOS = [
  {k: 'a', a0: 2.5,  a1: 5.0,  c0: 0.2,  c1: 3.0},
  {k: 'a', a0: 5.0,  a1: 7.5,  c0: 3.0,  c1: 7.2},
  {k: 'b', a0: 7.5,  a1: 10.0, c0: 6.0,  c1: 9.6},
  {k: 'b', a0: 10.0, a1: 12.5, c0: 9.6,  c1: 12.6},
  {k: 'b', a0: 12.5, a1: 17.5, c0: 14.2, c1: 22.4},
];
const tramoDe = t => TRAMOS.find(s => t >= s.a0 && t < s.a1) || null;
const tiempoClip = (s, t) => s.c0 + (s.c1 - s.c0) * inv(t, s.a0, s.a1);

/* ── los títulos de arriba ── {osc} = sobre fondo oscuro (blanco) ── */
const TITULOS = [
  {t0: 2.75, t1: 5.0,  tag: 'Cada invitado', l: [['SU PROPIA'], [{em: 'cámara'}]], sub: 'Desde su celular, sin instalar nada.'},
  {t0: 5.0,  t1: 7.5,  tag: 'Fotos contadas', l: [['SALE Y NO'], [{em: 'se repite'}]], sub: 'Como una descartable: las que tenés, son las que tenés.'},
  {t0: 7.5,  t1: 10.0, tag: 'Cuarto oscuro', osc: true, l: [['NADIE VE'], [{em: 'nada'}]], sub: 'Ni vos ni tus invitados. Todavía.'},
  {t0: 10.0, t1: 12.5, tag: 'Revelado', l: [['LLEGA EL'], [{em: 'revelado'}]], sub: 'A la hora que elijas.'},
  {t0: 12.5, t1: 17.3, tag: 'El álbum', l: [['CADA UNO'], ['VE ', {em: 'las suyas'}]], sub: 'Y el álbum completo de la fiesta.'},
  {t0: 17.5, t1: 22.2, tag: 'Para vos', l: [['TODAS LAS'], ['FOTOS, ', {em: 'para vos'}]], sub: 'Las de todos tus invitados, en un solo lugar.'},
];

/* ── los cuadros grabados, cargados a demanda ── */
const cache = new Map();
function cuadro(k, ct){
  const n = TOQUES()[k].cuadros;
  const i = clamp(Math.round(ct * FPS), 0, n - 1);
  const clave = k + i;
  if (!cache.has(clave)){
    cache.set(clave, new Promise((ok, no) => {
      const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('no cargó el cuadro ' + clave));
      im.src = `img-rollo/${k}/${String(i).padStart(4, '0')}.jpg`;
    }));
    if (cache.size > 40) cache.delete(cache.keys().next().value);
  }
  return cache.get(clave);
}
const cargar = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no cargó ' + src.slice(0, 60))); i.src = src; });

function rr(x, y, w, h, r){ ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function fuente(peso, px, fam, angosta){ ctx.font = `${peso} ${px}px ${fam}`; ctx.fontStretch = angosta ? 'condensed' : 'normal'; }

/* el destello de cuatro puntas, ámbar con trazo tinta */
function estrella(x, y, r, giro){
  ctx.save(); ctx.translate(x, y); ctx.rotate(giro);
  ctx.beginPath();
  for (let k = 0; k < 4; k++){
    const a = k * Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.quadraticCurveTo(0, 0, Math.cos(a + Math.PI / 2) * r, Math.sin(a + Math.PI / 2) * r);
  }
  ctx.closePath();
  ctx.fillStyle = AMBAR; ctx.fill(); ctx.lineWidth = Math.max(3, r * .09); ctx.strokeStyle = TINTA; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}
/* el punto-sello: centro ámbar, aro del color de la letra */
function puntoSello(x, y, r, aro){
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = aro; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * .52, 0, Math.PI * 2); ctx.fillStyle = AMBAR; ctx.fill();
}
/* cuánta oscuridad hay: se apagan las luces en 7,5 y se prenden en 10,0 */
const oscuro = t => suave(inv(t, 7.3, 7.75)) * (1 - suave(inv(t, 9.85, 10.1)));

/* ── el fondo: blanco, aro celeste, media luna azul y destellos; en el
   cuarto oscuro se apaga todo menos los destellos ── */
function fondo(t){
  ctx.fillStyle = BLANCO; ctx.fillRect(0, 0, W, H);
  const giro = t * .12;
  const ka = sale5(inv(t, 2.6, 3.8));
  ctx.save(); ctx.lineWidth = 84; ctx.strokeStyle = CEL;
  ctx.beginPath(); ctx.arc(1130 + Math.sin(t * .6) * 10, 980 + Math.cos(t * .5) * 14, 300 * ka, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  const kb = sale5(inv(t, 2.8, 4.0));
  ctx.beginPath(); ctx.arc(-40, 1850 + Math.sin(t * .45) * 12, 340 * kb, 0, Math.PI * 2); ctx.fillStyle = AZUL; ctx.fill();
  ctx.save(); ctx.lineWidth = 26; ctx.strokeStyle = CEL_CLARO;
  ctx.beginPath(); ctx.arc(-60, 760, 210 * kb, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  const o = oscuro(t);
  if (o > 0){ ctx.fillStyle = `rgba(12,26,51,${o})`; ctx.fillRect(0, 0, W, H); }
  const est = [[935, 650, 34, 3.4], [110, 1180, 26, 3.7], [960, 1620, 42, 4.0], [120, 600, 20, 4.2]];
  for (const [x, y, r, d] of est){
    const k = resorte(inv(t, d, d + .9));
    if (k <= 0) continue;
    estrella(x, y + Math.sin(t * 1.3 + x) * 8, r * k * (1 + .08 * Math.sin(t * 2.4 + y)), giro + x);
  }
}

/* ── el celular ── */
const SH = 1150, SW = Math.round(SH * 780 / 1386), BORDE = 20;
const PW = SW + BORDE * 2, PH = SH + BORDE * 2;
function celular(t){
  const ent = sale5(inv(t, 2.45, 3.6));
  let cy = 1262 + (1 - ent) * 1500, s = 1, rot = (1 - ent) * 8, sx = 1;
  cy += Math.sin(t * 2 * Math.PI / 4.3) * 7; rot += Math.sin(t * 2 * Math.PI / 5.7) * .45;
  // el giro cuando se apagan las luces (cámara → cuarto oscuro)
  const k = inv(t, 7.22, 7.78);
  if (k > 0 && k < 1) sx = Math.max(.02, Math.abs(Math.cos(k * Math.PI)));
  // un empujoncito en cada cambio
  for (const c of [5.0, 10.0, 12.5]){ const p = inv(t, c, c + .45); if (p > 0 && p < 1) s *= 1 + .025 * Math.sin(p * Math.PI); }
  // la salida: se va girando hacia abajo
  const cie = entra(inv(t, 17.3, 18.0));
  s *= 1 - .3 * cie; cy += 1500 * cie; rot += 12 * cie;
  return {cx: 540, cy, s, rot: rot * Math.PI / 180, sx};
}

async function dibujarCelular(t){
  if (t < 2.45 || t > 18.05) return;
  const s = tramoDe(t) || TRAMOS[TRAMOS.length - 1];
  const g = celular(t);
  const ct = tiempoClip(s, t);
  const img = await cuadro(s.k, ct);
  const idx = TRAMOS.indexOf(s), ant = TRAMOS[idx - 1];
  let imgAnt = null, kf = 1;
  if (ant && (ant.k !== s.k || Math.abs(ant.c1 - s.c0) > .05) && t - s.a0 < .18){ kf = (t - s.a0) / .18; imgAnt = await cuadro(ant.k, ant.c1); }
  ctx.save();
  ctx.translate(g.cx, g.cy); ctx.rotate(g.rot); ctx.scale(g.s * g.sx, g.s);
  ctx.save(); ctx.shadowColor = 'rgba(12,26,51,.28)'; ctx.shadowBlur = 70; ctx.shadowOffsetY = 34;
  rr(-PW / 2, -PH / 2, PW, PH, 78); ctx.fillStyle = oscuro(t) > .5 ? '#16294A' : TINTA; ctx.fill(); ctx.restore();
  ctx.fillStyle = TINTA; rr(PW / 2 - 2, -280, 8, 120, 4); ctx.fill(); rr(-PW / 2 - 6, -320, 8, 70, 4); ctx.fill(); rr(-PW / 2 - 6, -220, 8, 70, 4); ctx.fill();
  ctx.save(); rr(-SW / 2, -SH / 2, SW, SH, 60); ctx.clip();
  if (imgAnt) ctx.drawImage(imgAnt, -SW / 2, -SH / 2, SW, SH);
  ctx.globalAlpha = kf; ctx.drawImage(img, -SW / 2, -SH / 2, SW, SH); ctx.globalAlpha = 1;
  dibujarToques(s.k, ct);
  // el flash del disparo, adentro de la pantalla
  if (s.k === 'a'){
    for (const q of TOQUES().a.toques){
      if (q.y < .8) continue;
      const d = ct - q.ini;
      if (d > 0 && d < .22){ ctx.fillStyle = `rgba(255,255,255,${.55 * (1 - d / .22)})`; ctx.fillRect(-SW / 2, -SH / 2, SW, SH); }
    }
  }
  ctx.restore();
  rr(-66, -SH / 2 + 14, 132, 36, 18); ctx.fillStyle = '#050A14'; ctx.fill();
  ctx.restore();
}

/* el dedo: un círculo donde se tocó, que se hunde y deja una onda */
function dibujarToques(k, ct){
  for (const q of TOQUES()[k].toques){
    const a = ct - q.ini, d = ct - q.fin;
    if (a < -.22 || d > .55) continue;
    const x = -SW / 2 + q.x * SW, y = -SH / 2 + q.y * SH;
    const llega = sale(clamp((a + .22) / .22, 0, 1));
    const apretado = a >= 0 && d < 0;
    const se = d > 0 ? clamp(d / .55, 0, 1) : 0;
    const r = 40 * (apretado ? .84 : 1) * (.7 + .3 * llega);
    ctx.save();
    ctx.globalAlpha = llega * (1 - se);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = AZUL; ctx.stroke();
    if (d > 0){
      ctx.globalAlpha = 1 - se;
      ctx.beginPath(); ctx.arc(x, y, r + 70 * sale(se), 0, Math.PI * 2);
      ctx.lineWidth = 5; ctx.strokeStyle = CEL; ctx.stroke();
    }
    ctx.restore();
  }
}

/* el contador que baja con cada disparo: sale de los toques de verdad */
function contador(t){
  const s = TRAMOS[1];
  const disparos = TOQUES().a.toques.filter(q => q.y >= .8).map(q => s.a0 + (q.ini - s.c0) / (s.c1 - s.c0) * (s.a1 - s.a0));
  if (t < 4.6 || t > 7.5) return;
  const hechos = disparos.filter(d => t >= d).length;
  const ult = hechos ? disparos[hechos - 1] : 5.0;
  const salida = inv(t, 7.2, 7.5);
  const k = resorte(inv(t, 4.9, 5.6)) * (1 - sale(salida));
  if (k <= 0) return;
  const pop = 1 + .22 * Math.max(0, 1 - (t - ult) / .35) * (hechos ? 1 : 0);
  ctx.save(); ctx.translate(790, 700); ctx.rotate(.09); ctx.scale(k * pop, k * pop);
  rr(-190, -62, 380, 124, 62); ctx.fillStyle = AMBAR; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = TINTA; ctx.stroke();
  fuente(800, 96, TIT, true); ctx.fillStyle = TINTA; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(String(21 - hechos), -150, 6);
  fuente(700, 30, TXT, false); ctx.letterSpacing = '2px'; ctx.fillText('FOTOS', -40, -14); ctx.fillText('QUEDAN', -40, 24);
  ctx.restore();
}

/* ── texto: pedazos gordos y cursivos ── */
function medirPedazo(p, px){
  if (typeof p === 'string'){ fuente(800, px, TIT, true); ctx.letterSpacing = `${-.01 * px}px`; const w = ctx.measureText(p).width; ctx.letterSpacing = '0px'; return w; }
  ctx.font = `italic 400 ${px * 1.12}px ${SERIF}`; ctx.fontStretch = 'normal'; return ctx.measureText(p.em).width;
}
function pintarPedazos(segs, x, y, px, tinta, em){
  for (const p of segs){
    if (typeof p === 'string'){
      fuente(800, px, TIT, true); ctx.letterSpacing = `${-.01 * px}px`; ctx.fillStyle = tinta; ctx.fillText(p, x, y); ctx.letterSpacing = '0px';
    } else {
      ctx.font = `italic 400 ${px * 1.12}px ${SERIF}`; ctx.fontStretch = 'normal'; ctx.fillStyle = em; ctx.fillText(p.em, x, y);
    }
    x += medirPedazo(p, px);
  }
}
const anchoSegs = (segs, px) => segs.reduce((a, p) => a + medirPedazo(p, px), 0);

function sticker(txt, x, y, px, giro, k, fondoC = AZUL, letra = BLANCO){
  if (k <= 0) return;
  ctx.save();
  fuente(700, px, TXT, false); ctx.letterSpacing = `${px * .06}px`;
  const w = ctx.measureText(txt).width + px * 1.9, h = px * 2.1;
  ctx.translate(x + w / 2, y); ctx.rotate(giro); ctx.scale(k, k);
  rr(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = fondoC; ctx.fill();
  ctx.fillStyle = letra; ctx.textBaseline = 'middle'; ctx.fillText(txt, -w / 2 + px * .95, 2);
  ctx.restore();
}

function titulos(t){
  for (const b of TITULOS){
    if (t < b.t0 - .05 || t > b.t1 + .05) continue;
    const sal = inv(t, b.t1 - .26, b.t1);
    const X = 76, maxW = W - X * 2;
    let px = 128;
    for (const segs of b.l) px = Math.min(px, 128 * maxW / Math.max(maxW, anchoSegs(segs, 128)));
    const i0 = TITULOS.indexOf(b), prev = TITULOS[i0 - 1], nxt = TITULOS[i0 + 1];
    const mismo = prev && prev.tag === b.tag && Math.abs(prev.t1 - b.t0) < .01;
    const sigue = nxt && nxt.tag === b.tag && Math.abs(nxt.t0 - b.t1) < .01;
    const kt = mismo ? 1 : resorte(inv(t, b.t0, b.t0 + .7));
    const ks = sigue ? 1 : 1 - sale(sal);
    const tinta = b.osc ? BLANCO : TINTA, em = b.osc ? AMBAR : AZUL, gris = b.osc ? CEL : GRIS;
    sticker(b.tag.toUpperCase(), X, 150, 30, -.07, kt * ks, b.osc ? AMBAR : AZUL, b.osc ? TINTA : BLANCO);
    b.l.forEach((segs, i) => {
      const y = 318 + i * px * .9;
      const ent = sale5(inv(t, b.t0 + .08 + i * .09, b.t0 + .62 + i * .09));
      const off = (1 - ent) * px * 1.05 - sale(sal) * px * 1.05;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, y - px * .98, W, px * 1.3); ctx.clip();
      pintarPedazos(segs, X, y + off, px, tinta, em);
      let x = X;
      for (const p of segs){
        const w = medirPedazo(p, px);
        if (typeof p !== 'string'){
          const k = suave(inv(t, b.t0 + .5, b.t0 + 1.0)) * (1 - sal);
          ctx.beginPath(); ctx.lineCap = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = b.osc ? AZUL : CEL;
          ctx.moveTo(x + 6, y + off + 26);
          ctx.quadraticCurveTo(x + w * .5, y + off + 40, x + 6 + (w - 12) * k, y + off + 22 + 6 * (1 - k));
          if (k > .01) ctx.stroke();
          pintarPedazos([p], x, y + off, px, tinta, em);
        }
        x += w;
      }
      ctx.restore();
    });
    const ks2 = sale(inv(t, b.t0 + .35, b.t0 + .8)) * (1 - sal);
    if (ks2 > 0){
      ctx.save(); ctx.globalAlpha = ks2;
      fuente(500, 37, TXT, false); ctx.fillStyle = gris;
      ctx.fillText(b.sub, X, 318 + b.l.length * px * .9 + 16 + (1 - ks2) * 18);
      ctx.restore();
    }
  }
}

/* ── la portada: azul entero, el logo, y la frase de a una palabra por negra ── */
function portada(t){
  if (t > 3.2) return;
  const sube = suave(inv(t, 2.42, 3.05));
  ctx.save(); ctx.translate(0, -sube * H);
  ctx.fillStyle = AZUL; ctx.fillRect(0, 0, W, H + 4);
  if (sube > 0){ ctx.beginPath(); ctx.ellipse(W / 2, H, W * .75, 160 * sube, 0, 0, Math.PI); ctx.fill(); }
  ctx.lineWidth = 70; ctx.strokeStyle = CEL;
  ctx.beginPath(); ctx.arc(1080, 260, 250 * sale5(inv(t, 0, .9)), 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 1720, 300 * sale5(inv(t, .3, 1.3)), 0, Math.PI * 2); ctx.stroke();
  // el logo entero, la primera vez
  const kl = resorte(inv(t, 0, .8));
  if (kl > 0){
    const lw = 330, lh = lw * IMG.logo.height / IMG.logo.width;
    ctx.save(); ctx.translate(250, 250); ctx.scale(kl, kl); ctx.drawImage(IMG.logo, -lw / 2, -lh / 2, lw, lh); ctx.restore();
  }
  sticker('ROLLO ETERNO', 76, 470, 34, -.06, resorte(inv(t, .2, .9)), AMBAR, TINTA);
  const PAL = [
    {s: 'NADIE', t: .12}, {s: 'VE NADA', t: .12 + NEGRA}, {s: 'HASTA EL', t: .12 + 2 * NEGRA}, {em: 'revelado', t: .12 + 3 * NEGRA},
  ];
  const px = 236, y1 = 760;
  PAL.forEach((p, i) => {
    const k = inv(t, p.t, p.t + .38);
    if (k <= 0) return;
    const golpe = 1 + .22 * (1 - sale5(k));
    ctx.save();
    ctx.translate(W / 2, y1 + i * px * .84);
    ctx.scale(golpe, golpe); ctx.globalAlpha = Math.min(1, k * 3);
    ctx.textAlign = 'center';
    if (p.s){ fuente(800, px, TIT, true); ctx.fillStyle = BLANCO; ctx.fillText(p.s, 0, 0); }
    else {
      let f = px * 1.18; ctx.font = `italic 400 ${f}px ${SERIF}`;
      const w = ctx.measureText(p.em).width; if (w > 940) f *= 940 / w;
      ctx.font = `italic 400 ${f}px ${SERIF}`; ctx.fillStyle = AMBAR; ctx.fillText(p.em, 0, 0);
    }
    ctx.restore();
  });
  ctx.restore();
}

/* ── la pared de fotos (17,5–22,5): las de demo/, polaroids que entran
   volando una por corchea, con su rotación y su sombra ── */
const PARED = [
  [250, 880, -.13, -1], [570, 830, .06, 1], [860, 900, .11, 1],
  [300, 1190, .08, -1], [620, 1150, -.07, 1], [880, 1230, -.1, 1],
  [250, 1500, -.05, -1], [560, 1470, .1, -1], [870, 1540, .05, 1],
];
const ORDEN = [0, 7, 2, 4, 1, 8, 5, 3, 6];       // qué foto de demo/ va en cada lugar
function pared(t){
  if (t < 17.4 || t > 23.0) return;
  const sal = inv(t, 22.0, 22.5);
  PARED.forEach(([x, y, rot, lado], i) => {
    const t0 = 17.75 + i * NEGRA / 2;
    const k = inv(t, t0, t0 + .62);
    if (k <= 0) return;
    const e = sale5(k), r = resorte(clamp(k * 1.1, 0, 1));
    const ox = lado * (700 + (i % 3) * 160) * (1 - e) - sal * lado * 1500;
    const oy = -(1 - e) * 500 + sal * 300;
    const w = 330, h = 410, borde = 16;
    ctx.save();
    ctx.translate(x + ox, y + oy); ctx.rotate(rot + (1 - e) * lado * .7 + sal * lado * .4); ctx.scale(.7 + .3 * r, .7 + .3 * r);
    ctx.shadowColor = 'rgba(12,26,51,.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    ctx.fillStyle = BLANCO; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.shadowColor = 'transparent';
    const im = IMG.demo[ORDEN[i] % IMG.demo.length];
    const iw = w - borde * 2, ih = h - borde * 2 - 46, ar = iw / ih, br = im.width / im.height;
    let sw = im.width, sh = im.height, sx0 = 0, sy0 = 0;
    if (br > ar){ sw = im.height * ar; sx0 = (im.width - sw) / 2; } else { sh = im.width / ar; sy0 = (im.height - sh) / 2; }
    ctx.drawImage(im, sx0, sy0, sw, sh, -w / 2 + borde, -h / 2 + borde, iw, ih);
    // la marquita de la descartable en el borde de abajo
    puntoSello(-w / 2 + borde + 14, h / 2 - 30, 11, AZUL);
    fuente(700, 20, TXT, false); ctx.letterSpacing = '3px'; ctx.fillStyle = GRIS; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1).padStart(2, '0'), w / 2 - borde - 38, h / 2 - 29);
    ctx.restore();
  });
  // el contador que sube: 14 fotos de 7 invitados (los números de la demostración)
  const kc = resorte(inv(t, 19.2, 19.9)) * (1 - sale(inv(t, 22.0, 22.4)));
  if (kc > 0){
    const n = Math.round(14 * sale(inv(t, 19.3, 20.6)));
    sticker(`${n} FOTOS · 7 INVITADOS`, 330, 700, 38, .05, kc, AMBAR, TINTA);
  }
}

/* ── los tres pasos, sobre azul (22,5–25,0) ── */
const PASOS = [
  {n: '1', l: [['ESCANEAN'], [{em: 'el QR'}]], sub: 'Un código en cada mesa. Sin instalar nada.', t: 22.8},
  {n: '2', l: [['SACAN'], [{em: 'sus fotos'}]], sub: 'Sin ver ninguna. Como en una descartable.', t: 22.8 + NEGRA * 1.5},
  {n: '3', l: [['SE '], [{em: 'revela'}]], sub: 'A la hora que vos elijas.', t: 22.8 + NEGRA * 3},
];
function azul(t){
  if (t < 22.3) return;
  const k = suave(inv(t, 22.3, 23.0));
  ctx.beginPath(); ctx.arc(540, 1000, 2300 * k, 0, Math.PI * 2); ctx.fillStyle = AZUL; ctx.fill();
  if (t < 22.9) return;
  ctx.save(); ctx.lineWidth = 64; ctx.strokeStyle = CEL;
  ctx.beginPath(); ctx.arc(1090, 1500, 260 * sale5(inv(t, 23.0, 24.0)), 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(-20, 330, 200 * sale5(inv(t, 23.2, 24.2)), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function pasos(t){
  if (t < 22.7 || t > 25.3) return;
  const sal = entra(inv(t, 24.75, 25.2));
  PASOS.forEach((p, i) => {
    const e = sale5(inv(t, p.t, p.t + .6));
    if (e <= 0) return;
    const y = 470 + i * 400, px = 150;
    ctx.save(); ctx.translate((1 - e) * 1200 - sal * 1400, 0);
    // el sello con el número
    ctx.beginPath(); ctx.arc(170, y, 84, 0, Math.PI * 2); ctx.fillStyle = AMBAR; ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = BLANCO; ctx.stroke();
    fuente(800, 120, TIT, true); ctx.fillStyle = TINTA; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(p.n, 170, y + 42); ctx.textAlign = 'left';
    p.l.forEach((segs, j) => pintarPedazos(segs, 300, y - 6 + j * px * .86 - 40, px, BLANCO, CEL));
    fuente(500, 36, TXT, false); ctx.fillStyle = CEL_CLARO;
    ctx.fillText(p.sub, 300, y + 2 * px * .86 - 52);
    ctx.restore();
  });
}

/* ── el cierre (25,0–30): logo, ROLLO eterno, lo que trae y el contacto ── */
function cierre(t){
  if (t < 24.9) return;
  const kl = resorte(inv(t, 25.0, 25.9));
  if (kl > 0){
    const lw = 340, lh = lw * IMG.logo.height / IMG.logo.width;
    ctx.save(); ctx.translate(540, 250); ctx.scale(kl, kl); ctx.drawImage(IMG.logo, -lw / 2, -lh / 2, lw, lh); ctx.restore();
  }
  const lineas = [['ROLLO'], [{em: 'eterno'}]];
  lineas.forEach((segs, i) => {
    const px = 240, y = 650 + i * px * .84;
    const e = sale5(inv(t, 25.4 + i * .12, 26.0 + i * .12));
    const w = anchoSegs(segs, px);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - px, W, px * 1.25); ctx.clip();
    pintarPedazos(segs, (W - w) / 2, y + (1 - e) * px * 1.1, px, BLANCO, CEL);
    ctx.restore();
  });
  const ks = sale(inv(t, 26.0, 26.6));
  if (ks > 0){
    ctx.save(); ctx.globalAlpha = ks; ctx.textAlign = 'center';
    fuente(500, 44, TXT, false); ctx.fillStyle = BLANCO; ctx.fillText('La cámara descartable, en digital.', 540, 975 + (1 - ks) * 20);
    ctx.restore();
  }
  // lo que trae, de a uno por corchea (cada uno es de la web: Fotos contadas · Revelado a la hora que elijas · Todas las fotos para vos)
  const PEST = ['Fotos contadas', 'Revelado a tu hora', 'Todas las fotos para vos'];
  const filas = [[0, 1], [2]];
  filas.forEach((f, fi) => {
    fuente(700, 46, TXT, false);
    const anchos = f.map(i => ctx.measureText(PEST[i]).width + 46 * 1.6 + 40);
    const total = anchos.reduce((a, b) => a + b, 0) + 26 * (f.length - 1);
    let x = (W - total) / 2;
    f.forEach((i, j) => {
      const k = resorte(inv(t, 26.5 + i * NEGRA / 2, 26.5 + i * NEGRA / 2 + .7));
      const y = 1115 + fi * 124;
      if (k > 0){
        const giro = [-.06, .05, -.03][i];
        ctx.save();
        const w = anchos[j], h = 98;
        ctx.translate(x + w / 2, y); ctx.rotate(giro); ctx.scale(k, k);
        rr(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = i === 2 ? AMBAR : BLANCO; ctx.fill();
        puntoSello(-w / 2 + 42, 0, 18, AZUL);
        fuente(700, 46, TXT, false); ctx.fillStyle = TINTA; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.fillText(PEST[i], -w / 2 + 76, 3);
        ctx.restore();
      }
      x += anchos[j] + 26;
    });
  });
  // la mascota con la cámara, que salta una vez
  const km = inv(t, 27.4, 28.3);
  if (km > 0){
    const mw = 380, mh = mw * IMG.sobre.height / IMG.sobre.width;
    const y = 1370 + (1 - sale5(km)) * 600 - Math.sin(clamp((t - 27.9) / .6, 0, 1) * Math.PI) * 40;
    ctx.save(); ctx.translate(860, y); ctx.rotate(.08 * (1 - sale(km)));
    ctx.drawImage(IMG.sobre, -mw / 2, 0, mw, mh); ctx.restore();
  }
  // el contacto
  const kc = sale(inv(t, 27.8, 28.4));
  if (kc > 0){
    ctx.save(); ctx.globalAlpha = kc; const dy = (1 - kc) * 24; ctx.textAlign = 'left';
    fuente(500, 40, TXT, false); ctx.fillStyle = BLANCO; ctx.fillText('Pedí el tuyo. Escribinos', 76, 1520 + dy);
    fuente(800, 104, TIT, true); ctx.fillStyle = AMBAR; ctx.fillText('341 250-6451', 76, 1634 + dy);
    fuente(500, 38, TXT, false); ctx.fillStyle = CEL; ctx.fillText('clicketerno.com.ar', 76, 1710 + dy);
    ctx.restore();
  }
}

/* un destello blanco cortito cuando se prenden las luces (10,0) */
function destello(t){
  const k = 1 - inv(t, 10.0, 10.22);
  if (t >= 10.0 && k > 0){ ctx.fillStyle = `rgba(255,255,255,${.6 * k})`; ctx.fillRect(0, 0, W, H); }
}

async function dibujar(t){
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = '0px';
  ctx.clearRect(0, 0, W, H);
  fondo(t);
  await dibujarCelular(t);
  titulos(t);
  contador(t);
  destello(t);
  pared(t);
  azul(t);
  pasos(t);
  cierre(t);
  portada(t);
}

window.__listo = false; window.__dur = DUR; window.__fps = FPS;
window.pintar = t => dibujar(t);
(async () => {
  const c = document.getElementById('lienzo');
  c.width = W; c.height = H; ctx = c.getContext('2d');
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'img-rollo/toques.js';
    s.onload = ok; s.onerror = () => no(new Error('falta img-rollo/toques.js: corré capturar-rollo.js')); document.head.appendChild(s); });
  IMG.logo = await cargar('../marca/logos/logo-blanco.png');
  IMG.sobre = await cargar('../marca/mascota/sobre-foto.png');
  IMG.demo = await Promise.all((window.__DEMO || []).map(cargar));
  if (!IMG.demo.length) throw new Error('faltan las fotos de demo/');
  await document.fonts.load(`800 120px ${TIT}`);
  await document.fonts.load(`500 120px ${TIT}`);
  await document.fonts.load(`italic 400 120px ${SERIF}`);
  for (const p of [400, 500, 700]) await document.fonts.load(`${p} 36px ${TXT}`);
  await document.fonts.ready;
  if (!document.fonts.check(`800 120px ${TIT}`)) throw new Error('no cargó Bricolage');
  await dibujar(0);
  window.__listo = true;
})();
