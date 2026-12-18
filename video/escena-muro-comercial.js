/* ═══════════════════════════════════════════════════════════════
   MURO EN VIVO · el comercial · 1080x1920, 30 fps, 30 s, con música

   Para vender el muro: las fotos de los invitados, proyectadas en la
   pantalla del salón al instante. Con la MARCA NUEVA (manual del
   05/12/2026): blanco, azul que manda, celeste de relleno, ámbar de
   brillo, Bricolage 800 angosta, Instrument Serif cursiva en una o dos
   palabras, Hanken para leer.

   LO QUE SE VE ADENTRO DE LA PANTALLA Y DEL CELULAR ES LA DEMOSTRACIÓN
   DE VERDAD (/muro?demo=1), grabada cuadro a cuadro por
   capturar-muro-demo.js: la pantalla del salón con su QR, y el invitado
   eligiendo una foto y mandándola ("Ya está en la pantalla"). Las fotos
   de la pared son las de demo/. Nada se dibuja de mentira; lo único
   dibujado es el vuelo de la foto del celular a la pantalla, que es el
   gráfico que cuenta lo que la app hace.

   c1 y c2 son la pantalla del salón DESPUÉS de que el invitado mandó
   (la foto de demo/05.jpg y una dedicatoria): lo que se ve proyectado es
   lo que mandó, no otra cosa.

   Qué promete (todo sale de la web): código en cada mesa, moderación
   antes de proyectar, álbum para descargar. Sin precio: en la web es
   "Según tu fiesta".

   La rejilla es la música de musica-estado.py: 96 BPM, compás 2,5 s.

     0,0  portada: TODOS SACAN FOTOS. Y TODOS LAS ven
     2,5  la pantalla del salón sube, proyectando
     5,0  un QR y listo
     7,5  el celular: eligen una foto, ponen su nombre, la mandan
    10,0  "Ya está en la pantalla"; la foto sale del celular y vuela
    12,5  EL SALÓN MUESTRA ESA FOTO (grabación real, c1)
    15,0  el celular otra vez: escriben un mensaje
    17,4  el mensaje vuela y el salón lo muestra (grabación real, c2)
    20,0  la pared de fotos: todo queda en un álbum
    22,5  cierre: logo, MURO en vivo, contacto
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
   a = la pantalla del salón (16 s; las fotos arrancan en el 5) · b = el
   invitado (11,6 s). Marcas de b: subir 1,26 · eligió 2,77 · envió 7,0. */
const TRAMOS = [
  {k: 'a',  a0: 2.5,  a1: 5.0,  c0: 5.0,  c1: 7.6},
  {k: 'a',  a0: 5.0,  a1: 7.5,  c0: 7.6,  c1: 10.0},
  {k: 'b',  a0: 7.5,  a1: 8.5,  c0: 2.2,  c1: 3.4},      // elige la foto
  {k: 'b',  a0: 8.5,  a1: 10.0, c0: 5.0,  c1: 6.9},      // pone el nombre y la manda
  {k: 'b',  a0: 10.0, a1: 11.8, c0: 7.6,  c1: 8.9},      // "Ya está en la pantalla"
  {k: 'c1', a0: 11.8, a1: 15.0, c0: 0.2,  c1: 3.4},      // el salón con SU foto
  {k: 'b2', a0: 15.0, a1: 15.8, c0: 2.0,  c1: 3.4},      // abre "Dedicatoria"
  {k: 'b2', a0: 15.8, a1: 16.7, c0: 4.6,  c1: 6.4},      // escribe el mensaje
  {k: 'b2', a0: 16.7, a1: 17.4, c0: 8.7,  c1: 9.5},      // nombre y enviar
  {k: 'c2', a0: 17.4, a1: 20.0, c0: 0.2,  c1: 2.8},      // el salón con SU mensaje
];
const esTV = k => k === 'a' || k === 'c1' || k === 'c2';
const tramoDe = t => TRAMOS.find(s => t >= s.a0 && t < s.a1) || null;
const tiempoClip = (s, t) => s.c0 + (s.c1 - s.c0) * inv(t, s.a0, s.a1);

const TITULOS = [
  {t0: 2.75, t1: 5.0,  tag: 'La pantalla', l: [['EL SALÓN'], [{em: 'en vivo'}]], sub: 'Las fotos de tus invitados, proyectadas.'},
  {t0: 5.0,  t1: 7.5,  tag: 'Un QR', l: [['UN QR'], [{em: 'y listo'}]], sub: 'Cada invitado entra desde su celular.'},
  {t0: 7.5,  t1: 10.0, tag: 'El invitado', l: [['ELIGE'], [{em: 'una foto'}]], sub: 'Sin instalar nada. Pone su nombre y la manda.'},
  {t0: 10.0, t1: 12.4, tag: 'Listo', l: [['YA ESTÁ EN'], [{em: 'la pantalla'}]], sub: 'Aparece en el salón en segundos.'},
  {t0: 12.5, t1: 14.7, tag: 'En el salón', l: [['SE VE'], [{em: 'enorme'}]], sub: 'Su foto, con su nombre, para todos.'},
  {t0: 15.0, t1: 17.3, tag: 'Dedicatoria', l: [['O ESCRIBE'], [{em: 'un mensaje'}]], sub: 'Un saludo para los festejados.'},
  {t0: 17.5, t1: 19.8, tag: 'En el salón', l: [['Y SE LEE'], [{em: 'en grande'}]], sub: 'Se proyecta apenas lo manda.'},
  {t0: 20.0, t1: 22.2, tag: 'El álbum', l: [['TODO QUEDA'], ['EN UN ', {em: 'álbum'}]], sub: 'Para descargar cuando termina la fiesta.'},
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
      im.src = `img-muro-demo/${k}/${String(i).padStart(4, '0')}.jpg`;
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
const oscuro = () => 0;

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

/* ── el televisor y el celular ── */
const TW = 940, TH = Math.round(TW * 9 / 16), TB = 22;            // pantalla del salón
const SH = 1100, SW = Math.round(SH * 780 / 1386), BORDE = 20;      // celular
const PW = SW + BORDE * 2, PH = SH + BORDE * 2;
/* ventanas: [entra0, entra1, sale0, sale1] */
const V_TV = [[2.45, 3.6, 7.2, 7.8, 'izq'], [11.8, 12.5, 14.6, 15.0, 'abajo'], [17.4, 18.1, 19.7, 20.1, 'abajo']];
const V_CEL = [[7.35, 8.15, 11.3, 11.8], [14.95, 15.6, 16.9, 17.4]];
function posTV(t){
  const i = Math.max(0, V_TV.findIndex(w => t < w[3]));
  const [a0, a1, o0, o1, dir] = V_TV[i];
  const e = i === 0 ? sale5(inv(t, a0, a1)) : resorte(inv(t, a0, a1));
  const sa = entra(inv(t, o0, o1));
  let cx = 540, cy = 1130 + (1 - e) * 1400, rot = (1 - e) * -5;
  if (dir === 'izq'){ cx -= sa * 1300; rot += sa * -8; } else { cy += sa * 1300; rot += sa * 6; }
  cy += Math.sin(t * 2 * Math.PI / 4.3) * 6; rot += Math.sin(t * 2 * Math.PI / 5.7) * .3;
  let s = 1; const p = inv(t, 5.0, 5.45); if (p > 0 && p < 1) s *= 1 + .025 * Math.sin(p * Math.PI);
  return {cx, cy, s, rot: rot * Math.PI / 180};
}
function posCel(t){
  const i = Math.max(0, V_CEL.findIndex(w => t < w[3]));
  const [a0, a1, o0, o1] = V_CEL[i];
  const e = sale5(inv(t, a0, a1)), sa = entra(inv(t, o0, o1));
  let cx = 540 + (1 - e) * 1300, cy = 1250 + sa * 1300, rot = (1 - e) * 9 + sa * 9, s = 1;
  cy += Math.sin(t * 2 * Math.PI / 4.3) * 7; rot += Math.sin(t * 2 * Math.PI / 5.7) * .45;
  return {cx, cy, s, rot: rot * Math.PI / 180};
}

async function dibujarPantalla(t){
  const s = tramoDe(t);
  if (!s) return;
  const tv = esTV(s.k);
  const g = tv ? posTV(t) : posCel(t);
  const ct = tiempoClip(s, t);
  const img = await cuadro(s.k, ct);
  const idx = TRAMOS.indexOf(s), ant = TRAMOS[idx - 1];
  let imgAnt = null, kf = 1;
  if (ant && ant.k === s.k && Math.abs(ant.c1 - s.c0) > .05 && t - s.a0 < .18){ kf = (t - s.a0) / .18; imgAnt = await cuadro(ant.k, ant.c1); }
  const ancho = tv ? TW : SW, alto = tv ? TH : SH, radio = tv ? 14 : 60;
  ctx.save();
  ctx.translate(g.cx, g.cy); ctx.rotate(g.rot); ctx.scale(g.s, g.s);
  ctx.save(); ctx.shadowColor = 'rgba(12,26,51,.28)'; ctx.shadowBlur = 70; ctx.shadowOffsetY = 34;
  if (tv){
    rr(-TW / 2 - TB, -TH / 2 - TB, TW + TB * 2, TH + TB * 2, 30); ctx.fillStyle = TINTA; ctx.fill();
  } else { rr(-PW / 2, -PH / 2, PW, PH, 78); ctx.fillStyle = TINTA; ctx.fill(); }
  ctx.restore();
  if (tv){
    // el pie del televisor
    ctx.fillStyle = TINTA; rr(-60, TH / 2 + TB - 4, 120, 90, 8); ctx.fill(); rr(-230, TH / 2 + TB + 76, 460, 22, 11); ctx.fill();
    // el ledcito
    ctx.beginPath(); ctx.arc(0, TH / 2 + TB / 2 + 0, 4, 0, Math.PI * 2); ctx.fillStyle = AMBAR; ctx.fill();
  } else {
    ctx.fillStyle = TINTA; rr(PW / 2 - 2, -280, 8, 120, 4); ctx.fill(); rr(-PW / 2 - 6, -320, 8, 70, 4); ctx.fill(); rr(-PW / 2 - 6, -220, 8, 70, 4); ctx.fill();
  }
  ctx.save(); rr(-ancho / 2, -alto / 2, ancho, alto, radio); ctx.clip();
  if (imgAnt) ctx.drawImage(imgAnt, -ancho / 2, -alto / 2, ancho, alto);
  ctx.globalAlpha = kf; ctx.drawImage(img, -ancho / 2, -alto / 2, ancho, alto); ctx.globalAlpha = 1;
  if (!tv){ SWW = ancho; SHH = alto; dibujarToques(s.k, ct); }
  ctx.restore();
  if (!tv){ rr(-66, -SH / 2 + 14, 132, 36, 18); ctx.fillStyle = '#050A14'; ctx.fill(); }
  ctx.restore();
}
let SWW = SW, SHH = SH;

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

/* el QR, señalado: un aro que se dibuja y un cartelito (el QR está abajo a
   la derecha de la pantalla del salón, en la franja del pie) */
function qr(t){
  if (t < 5.3 || t > 7.4) return;
  const g = posTV(t), x0 = (.953 - .5) * TW, y0 = (.935 - .5) * TH;
  const k = resorte(inv(t, 5.4, 6.1)) * (1 - sale(inv(t, 7.1, 7.4)));
  if (k <= 0) return;
  ctx.save(); ctx.translate(g.cx, g.cy); ctx.rotate(g.rot); ctx.scale(g.s, g.s);
  ctx.beginPath(); ctx.arc(x0, y0, 46 * k, 0, Math.PI * 2); ctx.lineWidth = 8; ctx.strokeStyle = AMBAR; ctx.stroke();
  ctx.beginPath(); ctx.arc(x0, y0, 46 * k + 6, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = TINTA; ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.translate(g.cx + x0 - 40, g.cy + y0 + 150); ctx.rotate(-.07); ctx.scale(k, k);
  fuente(700, 36, TXT, false); ctx.letterSpacing = '2px';
  const w = ctx.measureText('ESCANEAN').width + 60;
  rr(-w, -44, w, 88, 44); ctx.fillStyle = AMBAR; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = TINTA; ctx.stroke();
  ctx.fillStyle = TINTA; ctx.textBaseline = 'middle'; ctx.fillText('ESCANEAN', -w + 30, 3);
  ctx.restore();
}

/* lo que mandó el invitado sale del celular, flota y vuela a la pantalla.
   Dibujado: es el gráfico que cuenta lo que la app hace; lo que se ve
   proyectado después es la grabación real. */
function chispas(t, t0){
  const k = inv(t, t0, t0 + .6);
  if (k > 0 && k < 1){
    for (let i = 0; i < 8; i++){
      const an = i / 8 * Math.PI * 2 + .3, r = 120 + 360 * sale(k);
      estrella(540 + Math.cos(an) * r * 1.3, 1130 + Math.sin(an) * r * .7, 22 * (1 - k) + 6, an);
    }
  }
}
function trayecto(t, t0){
  const a = sale5(inv(t, t0, t0 + .7)), b = suave(inv(t, t0 + .75, t0 + 1.35)), fin = inv(t, t0 + 1.3, t0 + 1.55);
  let y = lerp(1250, 940, a), esc = lerp(.35, 1, a), rot = lerp(.2, -.09, a);
  y = lerp(y, 1130, b); esc = lerp(esc, .72, b); rot = lerp(rot, 0, b);
  return {y, esc, rot, fin};
}
function vueloFoto(t){
  const t0 = 11.1;
  if (t < t0 || t > t0 + 1.6) return;
  const im = IMG.demo[4], {y, esc, rot, fin} = trayecto(t, t0);
  const w = 360, h = 450, borde = 16;
  ctx.save(); ctx.globalAlpha = 1 - fin; ctx.translate(540, y); ctx.rotate(rot); ctx.scale(esc, esc);
  ctx.shadowColor = 'rgba(12,26,51,.4)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24;
  ctx.fillStyle = BLANCO; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.shadowColor = 'transparent';
  const iw = w - borde * 2, ih = h - borde * 2 - 50, ar = iw / ih, br = im.width / im.height;
  let sw = im.width, sh = im.height, sx0 = 0, sy0 = 0;
  if (br > ar){ sw = im.height * ar; sx0 = (im.width - sw) / 2; } else { sh = im.width / ar; sy0 = (im.height - sh) / 2; }
  ctx.drawImage(im, sx0, sy0, sw, sh, -w / 2 + borde, -h / 2 + borde, iw, ih);
  puntoSello(-w / 2 + borde + 14, h / 2 - 32, 11, AZUL);
  fuente(700, 24, TXT, false); ctx.letterSpacing = '3px'; ctx.fillStyle = GRIS; ctx.textBaseline = 'middle'; ctx.fillText('SOFI', -w / 2 + borde + 38, h / 2 - 31);
  ctx.restore();
  chispas(t, t0 + 1.3);
}
function vueloMensaje(t){
  const t0 = 16.8;
  if (t < t0 || t > t0 + 1.6) return;
  const {y, esc, rot, fin} = trayecto(t, t0);
  const w = 700, h = 330;
  ctx.save(); ctx.globalAlpha = 1 - fin; ctx.translate(540, y); ctx.rotate(rot); ctx.scale(esc, esc);
  ctx.shadowColor = 'rgba(12,26,51,.4)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24;
  rr(-w / 2, -h / 2, w, h, 36); ctx.fillStyle = AZUL; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = BLANCO; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `italic 400 50px ${SERIF}`; ctx.fontStretch = 'normal';
  ctx.fillText('“Gracias por hacernos parte', 0, -40); ctx.fillText('de esta noche. ¡Los queremos!”', 0, 28);
  fuente(700, 26, TXT, false); ctx.letterSpacing = '3px'; ctx.fillStyle = CEL; ctx.fillText('SOFI', 0, 100);
  ctx.restore();
  chispas(t, t0 + 1.3);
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
  sticker('MURO EN VIVO', 76, 470, 34, -.06, resorte(inv(t, .2, .9)), AMBAR, TINTA);
  const PAL = [
    {s: 'TODOS', t: .12}, {s: 'SACAN FOTOS.', t: .12 + NEGRA}, {s: 'TODOS LAS', t: .12 + 2 * NEGRA}, {em: 'ven', t: .12 + 3 * NEGRA},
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
    if (p.s){ fuente(800, px, TIT, true); const w0 = ctx.measureText(p.s).width; if (w0 > 960){ fuente(800, px * 960 / w0, TIT, true); } ctx.fillStyle = BLANCO; ctx.fillText(p.s, 0, 0); }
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
const ORDEN = [3, 6, 9, 0, 7, 2, 8, 1, 5];       // qué foto de demo/ va en cada lugar
function pared(t){
  if (t < 19.9 || t > 22.9) return;
  const sal = inv(t, 22.1, 22.5);
  PARED.forEach(([x, y, rot, lado], i) => {
    const t0 = 20.1 + i * .2;
    const k = inv(t, t0, t0 + .55);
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
  const kc = resorte(inv(t, 20.8, 21.4)) * (1 - sale(inv(t, 22.1, 22.4)));
  if (kc > 0){
    const n = Math.round(14 * sale(inv(t, 20.9, 21.9)));
    sticker(`${n} FOTOS EN EL MURO`, 330, 700, 38, .05, kc, AMBAR, TINTA);
  }
}

/* ── los tres pasos, sobre azul (22,5–25,0) ── */
const PASOS = [
  {n: '1', l: [['ESCANEAN'], [{em: 'el QR'}]], sub: 'Un código en cada mesa.', t: 22.8},
  {n: '2', l: [['MODERÁS'], [{em: 'si querés'}]], sub: 'Mirás cada foto antes de proyectarla.', t: 22.8 + NEGRA * 1.5},
  {n: '3', l: [['SE VE'], [{em: 'en vivo'}]], sub: 'En la pantalla del salón, al instante.', t: 22.8 + NEGRA * 3},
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
function cierre(t0){
  const t = t0 + 2.0;
  if (t < 24.9) return;
  const kl = resorte(inv(t, 25.0, 25.9));
  if (kl > 0){
    const lw = 340, lh = lw * IMG.logo.height / IMG.logo.width;
    ctx.save(); ctx.translate(540, 250); ctx.scale(kl, kl); ctx.drawImage(IMG.logo, -lw / 2, -lh / 2, lw, lh); ctx.restore();
  }
  const lineas = [['MURO'], [{em: 'en vivo'}]];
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
    fuente(500, 44, TXT, false); ctx.fillStyle = BLANCO; ctx.fillText('Las fotos de tus invitados, en la pantalla.', 540, 975 + (1 - ks) * 20);
    ctx.restore();
  }
  // lo que trae, de a uno por corchea (cada uno es de la web: Fotos contadas · Revelado a la hora que elijas · Todas las fotos para vos)
  const PEST = ['Código en cada mesa', 'Moderación antes de proyectar', 'Álbum para descargar'];
  const filas = [[0], [1], [2]];
  filas.forEach((f, fi) => {
    fuente(700, 46, TXT, false);
    const anchos = f.map(i => ctx.measureText(PEST[i]).width + 46 * 1.6 + 40);
    const total = anchos.reduce((a, b) => a + b, 0) + 26 * (f.length - 1);
    let x = (W - total) / 2;
    f.forEach((i, j) => {
      const k = resorte(inv(t, 26.5 + i * NEGRA / 2, 26.5 + i * NEGRA / 2 + .7));
      const y = 1085 + fi * 112;
      if (k > 0){
        const giro = [-.05, .04, -.03][i];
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

/* un destello blanco cortito cuando aterriza en la pantalla */
function destello(t){
  for (const t0 of [12.4, 18.1]){
    const k = 1 - inv(t, t0, t0 + .22);
    if (t >= t0 && k > 0){ ctx.fillStyle = `rgba(255,255,255,${.55 * k})`; ctx.fillRect(0, 0, W, H); }
  }
}

async function dibujar(t){
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = '0px';
  ctx.clearRect(0, 0, W, H);
  fondo(t);
  await dibujarPantalla(t);
  qr(t);
  titulos(t);
  vueloFoto(t);
  vueloMensaje(t);
  destello(t);
  pared(t);
  azul(t);
  cierre(t);
  portada(t);
}

window.__listo = false; window.__dur = DUR; window.__fps = FPS;
window.pintar = t => dibujar(t);
(async () => {
  const c = document.getElementById('lienzo');
  c.width = W; c.height = H; ctx = c.getContext('2d');
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'img-muro-demo/toques.js';
    s.onload = ok; s.onerror = () => no(new Error('falta img-muro-demo/toques.js: corré capturar-rollo.js')); document.head.appendChild(s); });
  IMG.logo = await cargar('../marca/logos/logo-blanco.png');
  IMG.sobre = await cargar('../marca/mascota/sobre-envivo.png');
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
