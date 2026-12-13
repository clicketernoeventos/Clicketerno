/* ═══════════════════════════════════════════════════════════════
   CAPTAIN EXPERIENCE · video de venta · 1080x1920, 30 fps, 48 s

   Para vender el servicio del capitán de mesa. Marca nueva (azul,
   blanco, celeste, ámbar; Bricolage 800 angosta, Instrument Serif
   cursiva en una o dos palabras, Hanken para leer).

   LO QUE SE VE ADENTRO DEL CELULAR ES LA MUESTRA DE VERDAD
   (#/muestra), capturada por capturar-captain.js. Nada dibujado a
   mano haciéndose pasar por la app, salvo el visor del QR y las dos
   notificaciones del animador, que son motion graphics.

   Los tiempos de lo que suena viven en captain-tiempos.json y los lee
   esta escena y musica-captain.py: una sola fuente. 120 BPM, compás
   2 s, 24 compases. Todo es función de t (cada cuadro se pide por su
   tiempo), nada se acumula.
   ═══════════════════════════════════════════════════════════════ */
const W = 1080, H = 1920, FPS = 30;
const EV = window.__EV, DUR = EV.dur;
const BLANCO = '#FFFFFF', TINTA = '#0C1A33', AZUL = '#1F4A8A', AZUL2 = '#2C5C96',
  CEL = '#A8C8EA', CEL_CLARO = '#E3ECF6', AMBAR = '#F7EFC6', GRIS = '#4A5B78';
const TIT = '"Bricolage Grotesque"', SERIF = '"Instrument Serif"', TXT = '"Hanken Grotesk"';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const inv = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const sale5 = x => 1 - Math.pow(1 - x, 5);
const sale3 = x => 1 - Math.pow(1 - x, 3);
const resorte = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(2, -9 * x) * Math.cos(x * Math.PI * 2.6);
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const oscuro = c => c === AZUL || c === TINTA;

let ctx; const IMG = {};
const cargar = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no cargó ' + src)); i.src = src; });
function rr(x, y, w, h, r){ ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function fuente(peso, px, fam, angosta){ ctx.font = `${peso} ${px}px ${fam}`; ctx.fontStretch = angosta ? 'condensed' : 'normal'; }

/* texto con sombra dura opcional, giro y escala */
function txt(s, x, y, px, color, o = {}){
  const { fam = TIT, peso = 800, ang = true, al = 'center', alpha = 1, sh = 0, shc = TINTA, rot = 0, sx = 1, sy = 1, it = false } = o;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy);
  ctx.font = `${it ? 'italic ' : ''}${peso} ${px}px ${fam}`; ctx.fontStretch = ang ? 'condensed' : 'normal';
  ctx.textAlign = al; ctx.globalAlpha = alpha;
  if (sh){ ctx.fillStyle = shc; ctx.fillText(s, sh, sh); }
  ctx.fillStyle = color; ctx.fillText(s, 0, 0); ctx.restore();
}

/* ── los momentos que suenan: la escena los lee del mismo JSON ── */
const SLAM = EV.slam;
const ult = (lista, t) => { let r = null; for (const v of lista) if (v <= t) r = v; return r; };
const slamEn = t0 => { if (!SLAM.includes(t0)) throw new Error('palabra sin golpe en el JSON: ' + t0); return t0; };

/* el golpe de cada palabra: entra grande y asienta */
function golpe(t, t0){
  const u = inv(t, t0, t0 + .2);
  return { s: 1 + (1 - sale5(u)) * .85 + .05 * Math.exp(-(t - t0) * 12), a: clamp(u * 5, 0, 1) };
}

/* ═══ fondos ═══ */
const SEC = [[0, AZUL], [6, BLANCO], [14, AZUL], [16, CEL], [18, AZUL], [20, TINTA], [22, BLANCO], [24, AMBAR],
  [26, AZUL], [28, BLANCO], [30, CEL], [32, AZUL], [34, CEL], [38, AZUL]];
const secDe = t => { let i = 0; for (let k = 0; k < SEC.length; k++) if (SEC[k][0] <= t) i = k; return i; };

function patron(bg, t, idx){
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const osc = oscuro(bg);
  const cA = osc ? AZUL2 : (bg === BLANCO ? CEL_CLARO : bg === CEL ? '#C2D8F0' : '#EFE4A6');
  // aros que respiran con el pulso
  const pulso = t >= 4 ? Math.exp(-((t % .5)) * 9) : 0;
  ctx.save(); ctx.lineWidth = 90; ctx.strokeStyle = cA;
  for (let k = 0; k < 3; k++){
    const x = rnd(idx * 7 + k) * W, y = 300 + rnd(idx * 5 + k + 2) * 1300, r = 220 + rnd(idx * 3 + k) * 260;
    ctx.beginPath(); ctx.arc(x + Math.sin(t * .5 + k) * 30, y + Math.cos(t * .4 + k) * 30, r * (1 + pulso * .05), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  // puntitos de trama
  ctx.fillStyle = osc ? 'rgba(255,255,255,.07)' : 'rgba(31,74,138,.07)';
  for (let j = 0; j < 36; j++) for (let i = 0; i < 20; i++){
    const x = i * 60 + (j % 2) * 30, y = j * 56;
    const r = 5 + 3.5 * Math.sin(i * .6 + j * .5 + t * 1.8);
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2); ctx.fill();
  }
}

function fondo(t){
  const i = secDe(t), [t0, bg] = SEC[i];
  const prev = SEC[Math.max(0, i - 1)][1];
  const k = inv(t, t0, t0 + .42);
  if (i > 0 && k < 1 && prev !== bg){
    patron(prev, t, i - 1);
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H * .55, sale5(k) * 2300, 0, Math.PI * 2); ctx.clip();
    patron(bg, t, i); ctx.restore();
    // el borde del iris, celeste
    ctx.save(); ctx.lineWidth = 36 * (1 - k); ctx.strokeStyle = oscuro(bg) ? CEL : AZUL; ctx.globalAlpha = .8;
    ctx.beginPath(); ctx.arc(W / 2, H * .55, sale5(k) * 2300, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  } else patron(bg, t, i);
  // rayos del gancho y del cierre
  if (t < 4 || (t >= 38 && t < 48)){
    ctx.save(); ctx.translate(W / 2, H * .5); ctx.rotate(t * .08);
    for (let a = 0; a < 20; a++){
      ctx.rotate(Math.PI * 2 / 20);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-90, -2600); ctx.lineTo(90, -2600); ctx.closePath();
      ctx.fillStyle = a % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,0)'; ctx.fill();
    }
    ctx.restore();
  }
  return bg;
}

/* ═══ efectos ═══ */
function estrella(x, y, r, giro, col = AMBAR){
  ctx.save(); ctx.translate(x, y); ctx.rotate(giro); ctx.beginPath();
  for (let k = 0; k < 4; k++){
    const a = k * Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.quadraticCurveTo(0, 0, Math.cos(a + Math.PI / 2) * r, Math.sin(a + Math.PI / 2) * r);
  }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = Math.max(3, r * .09); ctx.strokeStyle = TINTA; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
}

function confeti(t, t0, x0, y0, n, seed, bg){
  const s = t - t0; if (s < 0 || s > 2.9) return;
  const cols = oscuro(bg) ? [BLANCO, CEL, AMBAR, BLANCO] : [AZUL, CEL, TINTA, AMBAR, AZUL];
  const k = 1.6;
  for (let i = 0; i < n; i++){
    const r1 = rnd(seed * 100 + i), r2 = rnd(seed * 100 + i + .5), r3 = rnd(seed * 100 + i + .77);
    const ang = -Math.PI / 2 + (r1 - .5) * Math.PI * 1.5, sp = 800 + r2 * 1500;
    const x = x0 + Math.cos(ang) * sp * (1 - Math.exp(-k * s)) / k;
    const y = y0 + Math.sin(ang) * sp * (1 - Math.exp(-k * s)) / k + .5 * 1700 * s * s;
    ctx.save(); ctx.translate(x, y); ctx.rotate(r3 * 6 + s * (4 + r1 * 8)); ctx.scale(1, Math.cos(s * (6 + r2 * 8) + r3 * 9));
    ctx.globalAlpha = 1 - inv(s, 2.0, 2.9); ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(-11, -6, 22, 12); ctx.restore();
  }
}

function monedas(t, t0, n, x0, y0, seed){
  const s = t - t0; if (s < 0 || s > 2.6) return;
  for (let i = 0; i < n; i++){
    const ss = s - i * .05; if (ss < 0) continue;
    const r1 = rnd(seed * 31 + i), r2 = rnd(seed * 17 + i + .3);
    const x = x0 + (r1 - .5) * 1000 * ss, y = y0 - (1300 + r2 * 700) * ss + 1500 * ss * ss;
    if (y > H + 80) continue;
    const w = Math.abs(Math.cos(ss * 13 + r1 * 6)) * 36 + 5;
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.ellipse(0, 0, w, 36, 0, 0, Math.PI * 2); ctx.fillStyle = AMBAR; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = TINTA; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, w * .55, 20, 0, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  }
}

function anillo(t, t0, x, y, col, max = 1100){
  const k = inv(t, t0, t0 + .75); if (k <= 0 || k >= 1) return;
  ctx.save(); ctx.globalAlpha = 1 - k; ctx.lineWidth = 70 * (1 - k) + 4; ctx.strokeStyle = col;
  ctx.beginPath(); ctx.arc(x, y, sale3(k) * max, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
}

function rayosGolpe(t, t0, x, y, col){
  const k = inv(t, t0, t0 + .5); if (k <= 0 || k >= 1) return;
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = .55 * (1 - k); ctx.fillStyle = col;
  for (let a = 0; a < 16; a++){
    ctx.rotate(Math.PI * 2 / 16);
    ctx.beginPath(); ctx.moveTo(0, 150 + sale5(k) * 500); ctx.lineTo(-24, 400 + sale5(k) * 1300); ctx.lineTo(24, 400 + sale5(k) * 1300); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function destellos(t, lista){
  for (const [x, y, r, d] of lista){
    const k = resorte(inv(t, d, d + .6)); if (k <= 0) continue;
    estrella(x, y + Math.sin(t * 1.5 + x) * 8, r * k * (1 + .1 * Math.sin(t * 3 + y)), t * .5 + x);
  }
}

/* ═══ el celular ═══ */
const PW = 658, PH = 1120, BEZ = 22;
function celular(img, cx, cy, s, rot, fn){
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(12,26,51,.38)'; ctx.shadowBlur = 70; ctx.shadowOffsetY = 34;
  rr(-PW / 2 - BEZ, -PH / 2 - BEZ, PW + BEZ * 2, PH + BEZ * 2, 88); ctx.fillStyle = TINTA; ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.save(); rr(-PW / 2, -PH / 2, PW, PH, 66); ctx.clip();
  ctx.fillStyle = '#14101c'; ctx.fillRect(-PW / 2, -PH / 2, PW, PH);
  if (img) ctx.drawImage(img, -PW / 2, -PH / 2, PW, PH);
  if (fn) fn();
  ctx.restore();
  rr(-PW / 2 - BEZ, -PH / 2 - BEZ, PW + BEZ * 2, PH + BEZ * 2, 88); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.stroke();
  ctx.restore();
}

/* ═══ rótulos ═══ */
const STY = { az: [AZUL, BLANCO], amb: [AMBAR, TINTA], cel: [CEL, TINTA], tin: [TINTA, BLANCO] };
function sticker(t, o){
  if (t < o.t || t >= o.t1) return;
  const k = resorte(inv(t, o.t, o.t + .38)); if (k <= 0) return;
  const px = o.px || 56, [bg, fg] = STY[o.s || 'amb'];
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(((o.r || 0) + (1 - k) * -12) * Math.PI / 180); ctx.scale(k, k);
  fuente(700, px, TXT, false); const w = ctx.measureText(o.txt).width + px * 1.6, h = px * 1.75;
  ctx.shadowColor = 'rgba(12,26,51,.28)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 12;
  rr(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 5; ctx.strokeStyle = TINTA; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.txt, 0, px * .04);
  ctx.restore();
}

/* título de dos renglones: el segundo en cursiva */
function titulo(t, t0, t1, l1, l2, bg, y1 = 300, px = 190){
  if (t < t0 || t >= t1) return;
  const ink = oscuro(bg) ? BLANCO : TINTA, em = oscuro(bg) ? (bg === TINTA ? AMBAR : CEL) : AZUL;
  const a = inv(t, t0, t0 + .2), b = inv(t, t0 + .12, t0 + .34);
  txt(l1, 540 - (1 - sale5(a)) * 420, y1, px, ink, { alpha: clamp(a * 4, 0, 1), sx: 1 + (1 - sale5(a)) * .15, sy: 1 + (1 - sale5(a)) * .15 });
  if (l2) txt(l2, 540 + (1 - sale5(b)) * 420, y1 + px * .98, px * 1.06, em, { fam: SERIF, peso: 400, ang: false, it: true, alpha: clamp(b * 4, 0, 1) });
}

/* ═══ cámara: temblor y destello en los golpes ═══ */
function temblor(t){
  let a = 0, ang = 0;
  for (const b of EV.boom){ const s = t - b; if (s >= 0 && s < .5){ a += 34 * Math.exp(-s * 9); } }
  for (const b of SLAM){ const s = t - b; if (s >= 0 && s < .3){ a += 9 * Math.exp(-s * 14); } }
  for (const b of EV.swish){ const s = t - b; if (s >= 0 && s < .25){ a += 6 * Math.exp(-s * 16); } }
  if (t >= EV.ticks.t0 && t < EV.ticks.t1 + .1) a += 4;
  return [(rnd(Math.floor(t * 60)) - .5) * a * 2, (rnd(Math.floor(t * 60) + 9) - .5) * a * 2];
}
function destelloBlanco(t){
  let k = 0;
  for (const b of EV.boom){ const s = t - b; if (s >= 0 && s < .3) k = Math.max(k, 1 - s / .3); }
  for (const b of EV.swish){ const s = t - b; if (s >= 0 && s < .1) k = Math.max(k, .22 * (1 - s / .1)); }
  if (k > 0){ ctx.fillStyle = `rgba(255,255,255,${.85 * k})`; ctx.fillRect(-60, -60, W + 120, H + 120); }
}

/* ═══ pie con el logo ═══ */
function pie(t, bg){
  if (t < 6 || t >= 38.2) return;
  const im = oscuro(bg) ? IMG.horBlanco : IMG.horAzul;
  const w = 430, h = w * im.height / im.width;
  ctx.globalAlpha = .95; ctx.drawImage(im, 540 - w / 2, 1822 - h / 2, w, h); ctx.globalAlpha = 1;
}

/* ═══════════ 0 – 4 · EL GANCHO ═══════════ */
const GANCHO = [
  [0, '¿Y SI', BLANCO, 540], [.5, 'CADA MESA', BLANCO, 290], [1, 'FUERA UN', BLANCO, 300], [1.5, 'EQUIPO?', AMBAR, 340],
  [2, 'Y CADA EQUIPO', BLANCO, 220], [2.5, 'TUVIERA', BLANCO, 400],
];
function gancho(t){
  if (t >= 4) return;
  for (let i = 0; i < GANCHO.length; i++){
    const [t0, s, col, px] = GANCHO[i], t1 = i + 1 < GANCHO.length ? GANCHO[i + 1][0] : 3;
    slamEn(t0);
    if (t < t0 || t >= t1) continue;
    const g = golpe(t, t0), rot = (i % 2 ? 1 : -1) * .05 * (1 - sale5(inv(t, t0, t0 + .3)));
    txt(s, 540, 1000, px, col, { sx: g.s, sy: g.s, alpha: g.a, rot, sh: 14, shc: TINTA });
    // un destello de color en la palabra
    if (i === 3) estrella(900 + Math.sin(t * 8) * 6, 640, 80 * resorte(inv(t, 1.5, 2)), t * 2);
  }
  // 3.0 "UN CAPITÁN?" y la compresión hacia el golpe
  slamEn(3);
  if (t >= 3){
    const g = golpe(t, 3), z = 1 + Math.pow(inv(t, 3.2, 4.0), 3) * 4, fade = 1 - inv(t, 3.8, 4.0);
    txt('UN', 540, 800, 480, BLANCO, { sx: g.s * z, sy: g.s * z, alpha: g.a * fade, sh: 14 });
    txt('capitán?', 540, 1120, 290, AMBAR, { fam: SERIF, peso: 400, ang: false, it: true, sx: g.s * z, sy: g.s * z, alpha: g.a * fade });
  }
  // barra de tensión
  if (t >= 2 && t < 4){
    ctx.fillStyle = AMBAR; ctx.fillRect(0, H - 26, W * inv(t, 2, 4), 26);
  }
}

/* ═══════════ 4 – 6 · LA REVELACIÓN ═══════════ */
function revelacion(t){
  if (t < 4 || t >= 6.3) return;
  const sal = 1 - inv(t, 5.9, 6.3);
  ctx.save(); ctx.globalAlpha = sal; ctx.translate(0, (1 - sal) * -300);
  slamEn(4.5);
  const g1 = golpe(t, 4), g2 = golpe(t, 4.5);
  txt('CAPTAIN', 540, 400, 300, BLANCO, { sx: g1.s, sy: g1.s, alpha: g1.a, sh: 16 });
  txt('EXPERIENCE', 540, 620, 214, AMBAR, { sx: g2.s, sy: g2.s, alpha: t >= 4.5 ? g2.a : 0, sh: 12 });
  // la mascota
  const km = resorte(inv(t, 4.15, 4.9));
  if (km > 0){
    const mw = 1290, mh = mw * IMG.festejo.height / IMG.festejo.width;
    ctx.save(); ctx.translate(540, 330 + (1 - km) * 1300 - Math.sin(clamp((t - 4.9) / .5, 0, 1) * Math.PI) * 50);
    ctx.rotate(Math.sin(t * 7) * .02 * inv(t, 4.9, 5.2)); ctx.drawImage(IMG.festejo, -mw / 2, 0, mw, mh); ctx.restore();
  }
  const ks = resorte(inv(t, 5.25, 5.7));
  if (ks > 0) txt('El juego por mesas para tu fiesta', 540, 1700, 50, BLANCO, { fam: TXT, peso: 500, ang: false, alpha: clamp(ks, 0, 1) });
  ctx.restore();
}

/* ═══════════ 6 – 12 · EL QR Y EL SOBRE ═══════════ */
const QRN = 25;
const qrMod = (i, j) => {
  const f = (a, b) => (i >= a && i < a + 7 && j >= b && j < b + 7);
  const marco = (a, b) => { const x = i - a, y = j - b; return x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4); };
  if (f(0, 0)) return marco(0, 0); if (f(QRN - 7, 0)) return marco(QRN - 7, 0); if (f(0, QRN - 7)) return marco(0, QRN - 7);
  if ((i < 8 && j < 8) || (i > QRN - 9 && j < 8) || (i < 8 && j > QRN - 9)) return false;
  return rnd(i * 31 + j * 17 + 5) > .52;
};
function dibujarQR(x, y, lado, col){
  const m = lado / QRN;
  ctx.fillStyle = col;
  for (let i = 0; i < QRN; i++) for (let j = 0; j < QRN; j++) if (qrMod(i, j)) ctx.fillRect(x + i * m, y + j * m, m + .6, m + .6);
}

function tarjetaQR(t){
  if (t < 6 || t >= 7.5) return;
  const k = resorte(inv(t, 6.0, 6.5));
  const mover = sale5(inv(t, 7.0, 7.45));
  const cx = 540 - mover * 270, cy = 1090 - mover * 430, sc = (1.0 - mover * .6) * (.6 + .4 * k);
  ctx.save(); ctx.globalAlpha = 1 - mover; ctx.translate(cx, cy + (1 - k) * 600); ctx.rotate((-3 - mover * 6) * Math.PI / 180); ctx.scale(sc, sc);
  ctx.shadowColor = 'rgba(12,26,51,.3)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 26;
  rr(-290, -400, 580, 800, 48); ctx.fillStyle = BLANCO; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 9; ctx.strokeStyle = TINTA; ctx.stroke();
  fuente(700, 32, TXT, false); ctx.textAlign = 'center'; ctx.fillStyle = AZUL; ctx.fillText('CAPTAIN EXPERIENCE', 0, -335);
  dibujarQR(-215, -290, 430, TINTA);
  txt('MESA 7', 0, 330, 150, AZUL);
  ctx.restore();
}

function visorQR(){
  // dentro de la pantalla del celular (coordenadas locales)
  ctx.fillStyle = '#0b1220'; ctx.fillRect(-PW / 2, -PH / 2, PW, PH);
  const t = window.__t;
  const k = resorte(inv(t, 7.0, 7.4));
  const snap = inv(t, 7.55, 7.7);
  const L = 440, ob = (1 - snap) * 0 + 0;
  ctx.save(); ctx.translate(0, -20);
  rr(-L / 2 - 14, -L / 2 - 14, L + 28, L + 28, 30); ctx.fillStyle = BLANCO; ctx.fill();
  dibujarQR(-L / 2, -L / 2, L, TINTA);
  // la línea que barre
  if (t >= 7.15 && t < 7.55){
    const p = inv(t, 7.15, 7.55), yy = -L / 2 + p * L;
    const g = ctx.createLinearGradient(0, yy - 90, 0, yy + 6);
    g.addColorStop(0, 'rgba(168,200,234,0)'); g.addColorStop(1, 'rgba(168,200,234,.75)');
    ctx.fillStyle = g; ctx.fillRect(-L / 2 - 14, yy - 90, L + 28, 96);
    ctx.fillStyle = CEL; ctx.fillRect(-L / 2 - 20, yy - 3, L + 40, 6);
  }
  // esquinas que se cierran al escanear
  const e = L / 2 + 44 - snap * 20 + (1 - k) * 80, l = 80;
  ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.strokeStyle = snap > 0 ? AMBAR : BLANCO;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]){
    ctx.beginPath(); ctx.moveTo(sx * e, sy * (e - l)); ctx.lineTo(sx * e, sy * e); ctx.lineTo(sx * (e - l), sy * e); ctx.stroke();
  }
  // el tilde
  if (t >= 7.55){
    const c = resorte(inv(t, 7.55, 7.95));
    ctx.save(); ctx.scale(c, c);
    ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2); ctx.fillStyle = AZUL; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = TINTA; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-52, 4); ctx.lineTo(-14, 44); ctx.lineTo(58, -40); ctx.lineWidth = 24; ctx.strokeStyle = BLANCO; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  fuente(700, 38, TXT, false); ctx.textAlign = 'center'; ctx.fillStyle = BLANCO;
  ctx.fillText(t >= 7.55 ? 'Mesa 7 · listo' : 'Apuntá al QR de tu mesa', 0, 370);
}

/* ═══ el celular de las escenas 7 – 26 y de la tanda rápida ═══ */
const SCREEN_CUTS = [
  // [t0, t1, imagen o 'visor', bg, rot, dir]
  [7.0, 8.0, 'visor', 4, 1], [8.0, 9.0, 'sobre', -4, -1], [9.0, 10.0, 'bienv', 4, 1], [10.0, 12.0, 'equipo', -4, -1],
  [12.0, 14.0, 'trivia', -4, 1], [14.0, 15.5, 'ruleta', 4, -1], [15.5, 16.0, 'reto', 4, -1],
  [16.0, 17.0, 'memo', -4, 1], [17.0, 18.0, 'palabra', 4, -1], [18.0, 20.0, 'puntos', -4, 1],
  [20.0, 21.0, 'cofreT', 4, -1], [21.0, 22.0, 'cofreP', 4, -1], [22.0, 24.0, 'tablero', -4, 1],
  [24.0, 26.0, 'ranking', 4, -1],
];
const TITS = [
  [7.0, 8.0, 'EL CAPITÁN', 'escanea'], [8.0, 9.0, 'ABRE EL', 'sobre'], [9.0, 10.0, 'NACE UN', 'capitán'], [10.0, 12.0, 'ARMA SU', 'equipo'],
  [12.0, 14.0, 'TRIVIA', 'con reloj'], [14.0, 16.0, 'RULETA', 'de retos'], [16.0, 17.0, 'MEMOTEST', 'de la fiesta'], [17.0, 18.0, 'PALABRA', 'secreta'],
  [18.0, 20.0, 'SUMÁS', 'puntos'], [20.0, 22.0, 'COFRES', 'sorpresa'], [22.0, 24.0, 'RANKING', 'en vivo'], [24.0, 26.0, '¡LLEGÁS', 'al #1!'],
];

function escenasCelular(t, bg){
  const cut = SCREEN_CUTS.find(c => t >= c[0] && t < c[1]); if (!cut) return;
  const [t0, t1, clave, rotB, dir] = cut;
  // el golpe de entrada: sólo cuando cambia la escena grande
  const u = inv(t, t0, t0 + .38), k = resorte(u);
  const entra = t0 === 7.0 ? sale5(inv(t, 7.0, 7.6)) : 1;
  const bob = Math.sin(t * 2.6) * 7;
  let cy = 1165 + bob + (t0 === 7.0 ? (1 - entra) * 1100 : (1 - k) * 160 * -dir);
  let s = (1 + (1 - k) * .12) * (t >= 4 ? 1 + .014 * Math.exp(-((t % .5)) * 10) : 1);
  let rot = rotB * k + dir * (1 - k) * 9 + Math.sin(t * 1.4) * .8;
  // la ruleta: el celular se sacude con cada click
  if (clave === 'ruleta'){
    const n = EV.ticks.n; let tk = 0;
    for (let i = 0; i < n; i++){ const tt = EV.ticks.t0 + (EV.ticks.t1 - EV.ticks.t0) * (1 - Math.pow(1 - i / n, 2)); const d = t - tt; if (d >= 0 && d < .12) tk = Math.max(tk, 1 - d / .12); }
    rot += tk * 2.2 * dir; s += tk * .02;
  }
  // el ranking de la cuenta regresiva: nunca toca el celular
  let img = IMG[clave];
  if (clave === 'ruleta' && t >= 15.5) img = IMG.reto;
  if (clave === 'cofreT' && t >= 21.0) img = IMG.cofreP;
  const mutado = clave === 'visor' ? () => { window.__t = t; visorQR(); } : null;
  celular(clave === 'visor' ? null : img, 540, cy, s, rot, mutado);
}

/* ═══ el contador del ranking (22.25 → 24.0) ═══ */
function chipRanking(t){
  if (t < 22 || t >= 26) return;
  const R = EV.rank;
  const v = t < R.t0 ? R.from : Math.max(R.to, R.from - Math.floor((t - R.t0) / R.dt + 1e-6) - 1);
  const tick = R.t0 + (R.from - v) * R.dt; const d = t - tick;
  const pop = t < R.t0 ? 0 : (d >= 0 && d < .18 ? 1 - d / .18 : 0) + (t >= 24 ? .5 * Math.exp(-(t - 24) * 6) : 0);
  const k = resorte(inv(t, 22.1, 22.5));
  ctx.save(); ctx.translate(830, 870); ctx.rotate(.09); ctx.scale(k * (1 + pop * .22), k * (1 + pop * .22));
  ctx.shadowColor = 'rgba(12,26,51,.3)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
  ctx.beginPath(); ctx.arc(0, 0, 150, 0, Math.PI * 2); ctx.fillStyle = v === 1 ? AMBAR : AZUL; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 8; ctx.strokeStyle = TINTA; ctx.stroke();
  txt('#' + v, 0, 62, 190, v === 1 ? TINTA : BLANCO);
  ctx.restore();
}

/* ═══ 24 – 26 · el #1 ═══ */
function primero(t){
  if (t < 24 || t >= 26) return;
  const g = golpe(t, 24.0);
  txt('#1', 830, 960, 420, TINTA, { sx: g.s, sy: g.s, alpha: 1, rot: .09, sh: 12, shc: BLANCO });
}

/* ═══ 26 – 34 · SIN APPS · ANIMADOR · PARA QUÉ FIESTA · TODOS JUEGAN ═══ */
function trofeo(x, y, s){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineWidth = 12; ctx.strokeStyle = TINTA; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = AMBAR;
  ctx.beginPath(); ctx.arc(-128, -90, 54, Math.PI * .5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(128, -90, 54, -Math.PI * .5, Math.PI * .5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-135, -200); ctx.lineTo(135, -200); ctx.bezierCurveTo(135, -40, 66, 4, 24, 22); ctx.lineTo(24, 74); ctx.lineTo(-24, 74); ctx.lineTo(-24, 22);
  ctx.bezierCurveTo(-66, 4, -135, -40, -135, -200); ctx.closePath(); ctx.fill(); ctx.stroke();
  rr(-80, 74, 160, 44, 12); ctx.fill(); ctx.stroke(); rr(-112, 118, 224, 44, 14); ctx.fillStyle = CEL; ctx.fill(); ctx.stroke();
  ctx.restore();
  estrella(x, y - 100 * s, 54 * s, 0, BLANCO);
}

function notificacion(t, t0, y, texto, bg){
  const k = resorte(inv(t, t0, t0 + .45)); if (k <= 0) return;
  ctx.save(); ctx.translate(540 + (1 - k) * 1200, y); ctx.rotate((y % 2 ? 1 : -1) * .02);
  ctx.shadowColor = 'rgba(12,26,51,.25)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 18;
  rr(-440, -90, 880, 180, 46); ctx.fillStyle = BLANCO; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 6; ctx.strokeStyle = TINTA; ctx.stroke();
  ctx.beginPath(); ctx.arc(-350, 0, 52, 0, Math.PI * 2); ctx.fillStyle = AZUL; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-376, 2); ctx.lineTo(-358, 22); ctx.lineTo(-322, -20); ctx.lineWidth = 12; ctx.strokeStyle = BLANCO; ctx.stroke();
  fuente(700, 40, TXT, false); ctx.textAlign = 'left'; ctx.fillStyle = TINTA; ctx.fillText(texto[0], -270, -6);
  fuente(400, 34, TXT, false); ctx.fillStyle = GRIS; ctx.fillText(texto[1], -270, 44);
  ctx.restore();
}

function bloque26(t){
  if (t < 26 || t >= 34) return;
  // 26 – 28 sin descargar nada
  if (t < 28){
    const L = [[26, 'SIN', BLANCO, 420], [26.5, 'DESCARGAR', BLANCO, 270], [27, 'NADA', AMBAR, 520]];
    L.forEach(([t0, s, col, px], i) => {
      slamEn(t0); if (t < t0) return;
      const g = golpe(t, t0), y = [520, 860, 1260][i];
      txt(s, 540, y, px, col, { sx: g.s, sy: g.s, alpha: g.a, sh: 12, rot: (i === 1 ? -.03 : .02) });
    });
    slamEn(27.5);
    if (t >= 27.5){
      const g = golpe(t, 27.5); txt('solo un QR', 540, 1560, 230, CEL, { fam: SERIF, peso: 400, ang: false, it: true, sx: g.s, sy: g.s, alpha: g.a });
    }
    destellos(t, [[170, 380, 40, 26.2], [930, 640, 54, 26.7], [900, 1760, 44, 27.4], [160, 1000, 34, 27.0]]);
    return;
  }
  // 28 – 30 el animador
  if (t < 30){
    titulo(t, 28.0, 30.0, 'EL ANIMADOR', 'aprueba', BLANCO, 300, 190);
    notificacion(t, 28.5, 880, ['El animador aprobó «Selfie»', 'Tu mesa sumó puntos'], BLANCO);
    notificacion(t, 29.0, 1130, ['El animador aprobó «Ruleta de retos»', 'Fotos y retos, en vivo'], BLANCO);
    notificacion(t, 29.5, 1380, ['¡Misión relámpago!', 'Llegó una nueva para tu mesa'], BLANCO);
    destellos(t, [[950, 560, 40, 28.3], [100, 1620, 36, 29.2]]);
    return;
  }
  // 30 – 32 para qué fiesta
  if (t < 32){
    const L = [[30, 'XV', TINTA, 460, 780], [30.5, 'BODAS', AZUL, 380, 1050], [31, 'CUMPLES', TINTA, 320, 1310], [31.5, 'EMPRESAS', AZUL, 280, 1560]];
    L.forEach(([t0, s, col, px, y], i) => {
      slamEn(t0); if (t < t0) return;
      const g = golpe(t, t0); txt(s, 540, y, px, col, { sx: g.s, sy: g.s, alpha: g.a, rot: (i % 2 ? .03 : -.03) * (1 - inv(t, t0, t0 + .4)) });
    });
    return;
  }
  // 32 – 34 todos juegan, una mesa gana
  if (t < 33){
    slamEn(32); const g = golpe(t, 32);
    txt('TODOS', 540, 760, 430, BLANCO, { sx: g.s, sy: g.s, alpha: g.a, sh: 14 });
    txt('JUEGAN.', 540, 1150, 400, CEL, { sx: g.s, sy: g.s, alpha: g.a, sh: 14 });
    return;
  }
  slamEn(33); const g = golpe(t, 33);
  txt('UNA MESA', 540, 640, 290, BLANCO, { sx: g.s, sy: g.s, alpha: g.a, sh: 14 });
  txt('GANA.', 540, 960, 400, AMBAR, { sx: g.s, sy: g.s, alpha: g.a, sh: 14 });
  const kt = resorte(inv(t, 33.15, 33.8));
  if (kt > 0) trofeo(540, 1390 + (1 - kt) * 500, 1.9 * kt);
  destellos(t, [[170, 1250, 52, 33.3], [900, 1180, 44, 33.45], [260, 1700, 34, 33.6], [860, 1700, 58, 33.5]]);
}

/* ═══ 34 – 38 · LA TANDA RÁPIDA ═══ */
const TANDA = ['tablero', 'trivia', 'ruleta', 'memo', 'palabra', 'puntos', 'cofreP', 'ranking'];
function tanda(t){
  if (t < 34 || t >= 38) return;
  const i = Math.floor((t - 34) / .5), t0 = 34 + i * .5;
  const k = resorte(inv(t, t0, t0 + .3)), dir = i % 2 ? -1 : 1;
  titulo(t, 34, 38, 'JUGANDO', 'toda la noche', CEL, 300, 190);
  celular(IMG[TANDA[i]], 540, 1245 + (1 - k) * 220 * -dir + Math.sin(t * 3) * 5, .94 + (1 - k) * .1, dir * 5 * k + dir * (1 - k) * 10, null);
}

/* ═══ 38 – 40 · TU FIESTA TAMBIÉN PUEDE JUGAR ═══ */
function remate(t){
  if (t < 38 || t >= 40) return;
  const L = [[38, 'TU FIESTA', BLANCO, 330], [38.5, 'TAMBIÉN', BLANCO, 380], [39, 'PUEDE', BLANCO, 460], [39.5, 'JUGAR.', AMBAR, 460]];
  L.forEach(([t0, s, col, px], i) => {
    const t1 = i + 1 < L.length ? L[i + 1][0] : 40;
    slamEn(t0); if (t < t0 || t >= t1) return;
    const g = golpe(t, t0), z = i === 3 ? 1 + Math.pow(inv(t, 39.7, 40), 3) * 3 : 1;
    txt(s, 540, 1000, px, col, { sx: g.s * z, sy: g.s * z, alpha: g.a * (1 - (i === 3 ? inv(t, 39.85, 40) : 0)), sh: 14, rot: (i % 2 ? 1 : -1) * .04 * (1 - sale5(inv(t, t0, t0 + .3))) });
  });
  if (t >= 38){ ctx.fillStyle = AMBAR; ctx.fillRect(0, H - 26, W * inv(t, 38, 39.75), 26); }
}

/* ═══ 40 – 48 · EL CIERRE ═══ */
function cierre(t){
  if (t < 40) return;
  const L = [[40, '¿LA QUERÉS', 250, 380], [40.5, 'EN TU', 250, 620]];
  L.forEach(([t0, s, px, y]) => { slamEn(t0); const g = golpe(t, t0); txt(s, 76, y, px, BLANCO, { al: 'left', sx: g.s, sy: g.s, alpha: g.a, sh: 12 }); });
  const ge = golpe(t, 40.6);
  if (t >= 40.6){ ctx.save(); ctx.translate(76, 900); ctx.scale(ge.s, ge.s); ctx.globalAlpha = ge.a;
    ctx.font = `italic 400 350px ${SERIF}`; ctx.fontStretch = 'normal'; ctx.fillStyle = AMBAR; ctx.textAlign = 'left'; ctx.fillText('fiesta?', 0, 0); ctx.restore(); }
  // la mascota que salta
  const km = resorte(inv(t, 40.3, 41.0));
  if (km > 0){
    const mw = 420, mh = mw * IMG.festejo.height / IMG.festejo.width;
    const salto = Math.abs(Math.sin((t - 41) * 3.1)) * 34 * inv(t, 41, 41.3);
    ctx.save(); ctx.translate(930, 1290 + (1 - km) * 900 - salto); ctx.rotate(.05 * Math.sin(t * 4));
    ctx.drawImage(IMG.festejo, -mw / 2, 0, mw, mh); ctx.restore();
  }
  // el contacto
  const kc = resorte(inv(t, 42.5, 43.0));
  if (kc > 0){
    txt('Escribinos al WhatsApp', 76, 1250, 46, BLANCO, { fam: TXT, peso: 500, ang: false, al: 'left', alpha: clamp(kc, 0, 1) });
    txt('341 250-6451', 76, 1388, 158, AMBAR, { al: 'left', sx: kc, sy: kc, alpha: clamp(kc, 0, 1) });
  }
  const kl = sale5(inv(t, 43.5, 44.0));
  if (kl > 0){
    ctx.save(); ctx.globalAlpha = kl; const dy = (1 - kl) * 26;
    txt('Probala vos, desde tu celu', 76, 1520 + dy, 44, CEL, { fam: TXT, peso: 500, ang: false, al: 'left' });
    txt('clicketerno.com.ar/captain', 76, 1590 + dy, 48, BLANCO, { fam: TXT, peso: 700, ang: false, al: 'left' });
    ctx.restore();
  }
  const kg = sale5(inv(t, 44.5, 45.2));
  if (kg > 0){
    const w = 560, h = w * IMG.logoBlanco.height / IMG.logoBlanco.width;
    ctx.save(); ctx.globalAlpha = kg; ctx.drawImage(IMG.logoBlanco, 76, 1680 + (1 - kg) * 40, 300, 300 * IMG.logoBlanco.height / IMG.logoBlanco.width); ctx.restore();
  }
  destellos(t, [[960, 300, 46, 40.4], [940, 820, 34, 40.8], [140, 1780, 30, 41.6], [980, 1100, 40, 42.0]]);
}

/* ═══ el cuadro completo ═══ */
async function dibujar(t){
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.shadowColor = 'transparent';
  ctx.clearRect(0, 0, W, H);
  const [dx, dy] = temblor(t);
  ctx.save(); ctx.translate(dx, dy);
  const bg = fondo(t);
  // rayos y anillos de los golpes
  for (const b of EV.boom){ rayosGolpe(t, b, 540, 960, oscuro(bg) ? BLANCO : AZUL); anillo(t, b, 540, 960, oscuro(bg) ? CEL : AZUL); anillo(t, b + .12, 540, 960, AMBAR, 800); }
  gancho(t);
  revelacion(t);
  tarjetaQR(t);
  // títulos y celular (7 – 26)
  for (const [t0, t1, a, b] of TITS) titulo(t, t0, t1, a, b, bg);
  titulo(t, 6.0, 7.0, 'UN QR', 'por mesa', bg);
  escenasCelular(t, bg);
  chipRanking(t);
  bloque26(t);
  tanda(t);
  remate(t);
  cierre(t);
  // stickers
  for (const o of EV.stickers) sticker(t, o);
  // confeti y monedas encima de todo
  EV.confetti.forEach(([t0, x, y, n], i) => confeti(t, t0, x, y, n, i + 3, bg));
  EV.coin.forEach(([t0, n, x, y], i) => monedas(t, t0, n, x, y, i + 1));
  pie(t, bg);
  ctx.restore();
  destelloBlanco(t);
}

window.__listo = false; window.__dur = DUR; window.__fps = EV.fps;
window.pintar = t => dibujar(t);
(async () => {
  const c = document.getElementById('lienzo');
  c.width = W; c.height = H; ctx = c.getContext('2d');
  const P = 'img-captain/';
  const claves = { sobre: '01-sobre', bienv: '02-bienvenida', equipo: '03-equipo', tablero: '04-tablero', trivia: '06-trivia-acierto',
    puntos: '07-trivia-puntos', ruleta: '08-ruleta-gira', reto: '09-ruleta-reto', memo: '10-memotest', palabra: '11-palabra',
    cofreT: '12-cofre-tarjeta', cofreP: '13-cofre-premio', ranking: '14-ranking' };
  for (const [k, f] of Object.entries(claves)) IMG[k] = await cargar(P + f + '.png');
  IMG.festejo = await cargar('../marca/mascota/sobre-festejo.png');
  IMG.logoBlanco = await cargar('../marca/logos/logo-blanco.png');
  IMG.horBlanco = await cargar('../marca/logos/horizontal-blanco.png');
  IMG.horAzul = await cargar('../marca/logos/horizontal-azul.png');
  await document.fonts.load(`800 120px ${TIT}`);
  await document.fonts.load(`italic 400 120px ${SERIF}`);
  for (const p of [400, 500, 700]) await document.fonts.load(`${p} 36px ${TXT}`);
  await document.fonts.ready;
  if (!document.fonts.check(`800 120px ${TIT}`)) throw new Error('no cargó Bricolage');
  await dibujar(0);
  window.__listo = true;
})();
