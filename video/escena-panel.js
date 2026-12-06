/* ═══════════════════════════════════════════════════════════════
   EL PANEL DE LA FIESTA · cómo se usa · 1080x1920, 30 fps, 30 s

   Para el cliente que recibe su panel: qué trae y cómo se usa, en
   treinta segundos. Con la MARCA NUEVA (manual del 05/12/2026): fondo
   blanco, azul que manda, celeste de relleno, ámbar de brillo,
   Bricolage 800 angosta en mayúscula, Instrument Serif cursiva para
   una o dos palabras, Hanken para leer.

   LO QUE SE VE ADENTRO DEL CELULAR ES EL PANEL DE VERDAD: la plantilla
   con los datos inventados de /panelmodelo, grabada cuadro a cuadro por
   capturar-panel.js. Mostrar una pantalla que no existe como si
   existiera es mentirle al cliente.

   La rejilla es la música de musica-estado.py: 96 BPM, compás 2,5 s,
   doce compases = 30 s. Cada cambio de tramo cae en un compás o en una
   negra.
   ═══════════════════════════════════════════════════════════════ */
const W = 1080, H = 1920, DUR = 30, FPS = 30;
const NEGRA = 60 / 96, COMPAS = NEGRA * 4;          // 0,625 · 2,5

const BLANCO = '#FFFFFF', PAPEL = '#F5F8FC', TINTA = '#0C1A33', AZUL = '#1F4A8A',
  CEL = '#A8C8EA', CEL_CLARO = '#E3ECF6', AMBAR = '#F7EFC6', GRIS = '#4A5B78';
const TIT = '"Bricolage Grotesque"', SERIF = '"Instrument Serif"', TXT = '"Hanken Grotesk"';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const inv = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const sale = x => 1 - Math.pow(1 - x, 3);
const sale5 = x => 1 - Math.pow(1 - x, 5);
const entra = x => x * x * x;
const suave = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const resorte = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(2, -9 * x) * Math.cos(x * Math.PI * 2.6);
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

let ctx; const IMG = {};
const TOQUES = () => window.__TOQUES || {a: {toques: [], cuadros: 1, marcas: {}}};

/* ── qué pedazo de la grabación se ve en cada momento ──
   [a0, a1] del video ↔ [c0, c1] de la grabación (segundos). Las marcas
   de la grabación (capturar-panel.js): clave 0 · resumen 2,06 ·
   invitados 10,41 · mesas 15,89 · comidas 20,44 · mensajes 22,87 ·
   fin 27,31. */
const TRAMOS = [
  {a0: 2.5,  a1: 5.0,  c0: 0.25, c1: 3.2},    // escribe la clave y entra
  {a0: 5.0,  a1: 7.5,  c0: 3.2,  c1: 6.3},    // el número grande y los datos
  {a0: 7.5,  a1: 10.0, c0: 6.3,  c1: 9.9},    // las últimas respuestas
  {a0: 10.0, a1: 12.5, c0: 10.4, c1: 12.6},   // invitados: cada familia
  {a0: 12.5, a1: 15.0, c0: 12.6, c1: 15.5},   // copiar link
  {a0: 15.0, a1: 18.0, c0: 15.9, c1: 20.2},   // mesas
  {a0: 18.0, a1: 20.5, c0: 20.5, c1: 22.8},   // comidas
  {a0: 20.5, a1: 25.2, c0: 22.9, c1: 27.3},   // mensajes
];
const tramoDe = t => TRAMOS.find(s => t >= s.a0 && t < s.a1) || null;
const tiempoClip = (s, t) => s.c0 + (s.c1 - s.c0) * inv(t, s.a0, s.a1);

/* ── los títulos de arriba: qué trae y cómo se usa ──
   Cada renglón es una lista de pedazos; {em} va en cursiva azul. */
const TITULOS = [
  {t0: 2.75, t1: 5.0,  tag: 'Paso 1', l: [['ENTRÁS CON'], [{em: 'tu clave'}]], sub: 'Te la pasamos junto con tu invitación.'},
  {t0: 5.0,  t1: 7.5,  tag: 'Resumen', l: [['CUÁNTOS VIENEN,'], [{em: 'en vivo'}]], sub: 'Se actualiza cada vez que entrás.'},
  {t0: 7.5,  t1: 10.0, tag: 'Resumen', l: [['QUIÉN RESPONDIÓ'], ['Y QUÉ TE ', {em: 'dijo'}]], sub: 'Las últimas respuestas, con sus mensajes.'},
  {t0: 10.0, t1: 12.5, tag: 'Invitados', l: [['CADA FAMILIA,'], [{em: 'su link'}]], sub: 'Con sus lugares y si ya respondió.'},
  {t0: 12.5, t1: 15.0, tag: 'Invitados', l: [['LO COPIÁS'], ['Y LO ', {em: 'mandás'}]], sub: 'Por WhatsApp. El panel sabe quién responde.'},
  {t0: 15.0, t1: 18.0, tag: 'Mesas', l: [['ARMÁS LAS'], [{em: 'mesas'}]], sub: 'Ubicás a cada uno y ves cuántos lugares quedan.'},
  {t0: 18.0, t1: 20.5, tag: 'Comidas', l: [['LAS COMIDAS,'], [{em: 'para el salón'}]], sub: 'Vegetarianos, celíacos y más, con su mesa.'},
  {t0: 20.5, t1: 24.6, tag: 'Mensajes', l: [['LOS MENSAJES,'], [{em: 'para siempre'}]], sub: 'Copialos, bajalos en Excel o guardalos en PDF.'},
];

/* ── los cuadros de la grabación, cargados a demanda ── */
const cache = new Map();
function cuadro(ct){
  const n = TOQUES().a.cuadros;
  const i = clamp(Math.round(ct * FPS), 0, n - 1);
  if (!cache.has(i)){
    cache.set(i, new Promise((ok, no) => {
      const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('no cargó el cuadro ' + i));
      im.src = `img-panel/a/${String(i).padStart(4, '0')}.jpg`;
    }));
    if (cache.size > 40) cache.delete(cache.keys().next().value);
  }
  return cache.get(i);
}
const cargar = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no cargó ' + src)); i.src = src; });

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

/* ── el fondo: blanco, un aro celeste cortado por el borde, una media
   luna azul abajo y destellos. Todo se mueve apenas, a otra velocidad
   que el celular (paralaje). ── */
function fondo(t){
  ctx.fillStyle = BLANCO; ctx.fillRect(0, 0, W, H);
  const giro = t * .12;
  // el aro celeste, cortado por la derecha
  const ka = sale5(inv(t, 2.6, 3.8));
  ctx.save(); ctx.lineWidth = 84; ctx.strokeStyle = CEL;
  ctx.beginPath(); ctx.arc(1130 + Math.sin(t * .6) * 10, 980 + Math.cos(t * .5) * 14, 300 * ka, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // la media luna azul de abajo a la izquierda
  const kb = sale5(inv(t, 2.8, 4.0));
  ctx.beginPath(); ctx.arc(-40, 1850 + Math.sin(t * .45) * 12, 340 * kb, 0, Math.PI * 2); ctx.fillStyle = AZUL; ctx.fill();
  // un aro azul finito arriba a la izquierda
  ctx.save(); ctx.lineWidth = 26; ctx.strokeStyle = CEL_CLARO;
  ctx.beginPath(); ctx.arc(-60, 760, 210 * kb, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  // destellos: entran con resorte y respiran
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
  // entra desde abajo cuando se va la portada azul
  const ent = sale5(inv(t, 2.45, 3.6));
  let cy = 1262 + (1-ent) * 1500, s = 1, rot = (1 - ent) * 8, sx = 1;
  // flota: dos senos con periodos que no coinciden nunca
  cy += Math.sin(t * 2 * Math.PI / 4.3) * 7; rot += Math.sin(t * 2 * Math.PI / 5.7) * .45;
  // el giro en el golpe del compás 6: de invitados a mesas
  const k = inv(t, 14.72, 15.28);
  if (k > 0 && k < 1) sx = Math.max(.02, Math.abs(Math.cos(k * Math.PI)));
  // un empujoncito en cada cambio de pestaña
  for (const c of [5.0, 10.0, 18.0, 20.5]){ const p = inv(t, c, c + .45); if (p > 0 && p < 1) s *= 1 + .025 * Math.sin(p * Math.PI); }
  // el cierre: se achica y se hunde mientras crece el círculo azul
  const cie = entra(inv(t, 24.45, 25.25));
  s *= 1 - .35 * cie; cy += 900 * cie; rot += -6 * cie;
  return {cx: 540, cy, s, rot: rot * Math.PI / 180, sx};
}

async function dibujarCelular(t){
  if (t < 2.45 || t > 25.3) return;
  const s = tramoDe(t) || TRAMOS[TRAMOS.length - 1];
  const g = celular(t);
  const ct = tiempoClip(s, t);
  const img = await cuadro(ct);
  // un fundido corto donde la grabación salta
  const idx = TRAMOS.indexOf(s), ant = TRAMOS[idx - 1];
  let imgAnt = null, kf = 1;
  if (ant && Math.abs(ant.c1 - s.c0) > .05 && t - s.a0 < .18){ kf = (t - s.a0) / .18; imgAnt = await cuadro(ant.c1); }
  ctx.save();
  ctx.translate(g.cx, g.cy); ctx.rotate(g.rot); ctx.scale(g.s * g.sx, g.s);
  ctx.save(); ctx.shadowColor = 'rgba(12,26,51,.28)'; ctx.shadowBlur = 70; ctx.shadowOffsetY = 34;
  rr(-PW / 2, -PH / 2, PW, PH, 78); ctx.fillStyle = TINTA; ctx.fill(); ctx.restore();
  // botones del costado
  ctx.fillStyle = TINTA; rr(PW / 2 - 2, -280, 8, 120, 4); ctx.fill(); rr(-PW / 2 - 6, -320, 8, 70, 4); ctx.fill(); rr(-PW / 2 - 6, -220, 8, 70, 4); ctx.fill();
  ctx.save(); rr(-SW / 2, -SH / 2, SW, SH, 60); ctx.clip();
  if (imgAnt) ctx.drawImage(imgAnt, -SW / 2, -SH / 2, SW, SH);
  ctx.globalAlpha = kf; ctx.drawImage(img, -SW / 2, -SH / 2, SW, SH); ctx.globalAlpha = 1;
  dibujarToques(ct);
  ctx.restore();
  rr(-66, -SH / 2 + 14, 132, 36, 18); ctx.fillStyle = '#050A14'; ctx.fill();
  ctx.restore();
}

/* el dedo: un círculo donde se tocó, que se hunde y deja una onda */
function dibujarToques(ct){
  for (const q of TOQUES().a.toques){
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

/* ── un renglón de título con pedazos gordos y cursivos ── */
function medirPedazo(p, px){
  if (typeof p === 'string'){ fuente(800, px, TIT, true); ctx.letterSpacing = `${-.01 * px}px`; const w = ctx.measureText(p).width; ctx.letterSpacing = '0px'; return w; }
  fuente(400, px * 1.12, SERIF, false); ctx.font = `italic 400 ${px * 1.12}px ${SERIF}`; return ctx.measureText(p.em).width;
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

/* el sticker: pastilla tinta girada, con texto blanco */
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
    const px = 128, X = 76;
    // el sticker de la sección, con resorte; si la sección sigue igual, no rebota otra vez
    const prev = TITULOS[TITULOS.indexOf(b) - 1];
    const mismo = prev && prev.tag === b.tag && Math.abs(prev.t1 - b.t0) < .01;
    const nxt = TITULOS[TITULOS.indexOf(b) + 1];
    const sigue = nxt && nxt.tag === b.tag && Math.abs(nxt.t0 - b.t1) < .01;
    const kt = mismo ? 1 : resorte(inv(t, b.t0, b.t0 + .7));
    const ks = sigue ? 1 : 1 - sale(sal);
    sticker(b.tag.toUpperCase(), X, 150, 30, -.07, kt * ks);
    // los renglones suben desde una máscara, de a uno
    b.l.forEach((segs, i) => {
      const y = 318 + i * px * .9;
      const ent = sale5(inv(t, b.t0 + .08 + i * .09, b.t0 + .62 + i * .09));
      const off = (1 - ent) * px * 1.05 - sale(sal) * px * 1.05;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, y - px * .98, W, px * 1.3); ctx.clip();
      pintarPedazos(segs, X, y + off, px, TINTA, AZUL);
      // el subrayado celeste debajo de la cursiva, que se dibuja de izquierda a derecha
      let x = X;
      for (const p of segs){
        const w = medirPedazo(p, px);
        if (typeof p !== 'string'){
          const k = suave(inv(t, b.t0 + .5, b.t0 + 1.0)) * (1 - sal);
          ctx.beginPath(); ctx.lineCap = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = CEL;
          ctx.moveTo(x + 6, y + off + 26);
          ctx.quadraticCurveTo(x + w * .5, y + off + 40, x + 6 + (w - 12) * k, y + off + 22 + 6 * (1 - k));
          if (k > .01) ctx.stroke();
          // el texto va otra vez arriba del trazo
          pintarPedazos([p], x, y + off, px, TINTA, AZUL);
        }
        x += w;
      }
      ctx.restore();
    });
    // la bajada
    const ks2 = sale(inv(t, b.t0 + .35, b.t0 + .8)) * (1 - sal);
    if (ks2 > 0){
      ctx.save(); ctx.globalAlpha = ks2;
      fuente(500, 37, TXT, false); ctx.fillStyle = GRIS;
      ctx.fillText(b.sub, X, 318 + b.l.length * px * .9 + 16 + (1 - ks2) * 18);
      ctx.restore();
    }
  }
}

/* ── la portada: azul entero, cuatro palabras, una por negra ── */
function portada(t){
  if (t > 3.2) return;
  const sube = suave(inv(t, 2.42, 3.05));       // el azul se va para arriba
  const y0 = -sube * H;
  ctx.save(); ctx.translate(0, y0);
  ctx.fillStyle = AZUL; ctx.fillRect(0, 0, W, H + 4);
  // el borde de abajo, redondeado mientras sube
  if (sube > 0){ ctx.beginPath(); ctx.ellipse(W / 2, H, W * .75, 160 * sube, 0, 0, Math.PI); ctx.fill(); }
  // aros celestes cortados por los bordes
  ctx.lineWidth = 70; ctx.strokeStyle = CEL;
  ctx.beginPath(); ctx.arc(1080, 260, 250 * sale5(inv(t, 0, .9)), 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 1720, 300 * sale5(inv(t, .3, 1.3)), 0, Math.PI * 2); ctx.stroke();
  const PAL = [
    {s: '¿QUIÉN', t: .12}, {s: 'VIENE', t: .12 + NEGRA}, {s: 'A TU', t: .12 + 2 * NEGRA}, {em: 'fiesta?', t: .12 + 3 * NEGRA},
  ];
  const px = 230, y1 = 640;
  PAL.forEach((p, i) => {
    const k = inv(t, p.t, p.t + .38);
    if (k <= 0) return;
    const golpe = 1 + .22 * (1 - sale5(k));
    ctx.save();
    ctx.translate(W / 2, y1 + i * px * .86);
    ctx.scale(golpe, golpe); ctx.globalAlpha = Math.min(1, k * 3);
    ctx.textAlign = 'center';
    if (p.s){ fuente(800, px, TIT, true); ctx.fillStyle = BLANCO; ctx.fillText(p.s, 0, 0); }
    else { ctx.font = `italic 400 ${px * 1.18}px ${SERIF}`; ctx.fillStyle = AMBAR; ctx.fillText(p.em, 0, 0); }
    ctx.restore();
  });
  // el sticker de arriba
  sticker('TU PANEL DE LA FIESTA', 250, 300, 32, -.06, resorte(inv(t, .1, .8)), BLANCO, AZUL);
  ctx.restore();
}

/* ── el cierre: un círculo azul que crece desde el celular ── */
function cierre(t){
  if (t < 24.35) return;
  const k = suave(inv(t, 24.35, 25.25));
  ctx.beginPath(); ctx.arc(540, 1260, 2300 * k, 0, Math.PI * 2); ctx.fillStyle = AZUL; ctx.fill();
  if (t < 24.9) return;
  // aros celestes
  ctx.save(); ctx.lineWidth = 64; ctx.strokeStyle = CEL;
  ctx.beginPath(); ctx.arc(1090, 1500, 260 * sale5(inv(t, 25.0, 26.0)), 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(-20, 330, 200 * sale5(inv(t, 25.2, 26.2)), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // el logo
  const kl = resorte(inv(t, 25.0, 25.9));
  if (kl > 0){
    const lw = 470, lh = lw * IMG.logo.height / IMG.logo.width;
    ctx.save(); ctx.translate(540, 360); ctx.scale(kl, kl);
    ctx.drawImage(IMG.logo, -lw / 2, -lh / 2, lw, lh); ctx.restore();
  }
  // la frase
  const px = 132, lineas = [['TU FIESTA,'], [{em: 'en tu celular'}]];
  lineas.forEach((segs, i) => {
    const y = 740 + i * px * .9;
    const e = sale5(inv(t, 25.45 + i * .1, 26.05 + i * .1));
    let w = 0; for (const p of segs) w += medirPedazo(p, px);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y - px, W, px * 1.3); ctx.clip();
    pintarPedazos(segs, (W - w) / 2, y + (1 - e) * px * 1.1, px, BLANCO, CEL);
    ctx.restore();
  });
  // las pestañas, de a una por corchea
  const PEST = ['Resumen', 'Invitados', 'Mesas', 'Comidas', 'Mensajes', 'Excel y PDF'];
  const filas = [[0, 1], [2, 3], [4, 5]];
  filas.forEach((f, fi) => {
    const anchos = f.map(i => { fuente(700, 48, TXT, false); return ctx.measureText(PEST[i]).width + 48 * 1.6 + 40; });
    const total = anchos.reduce((a, b) => a + b, 0) + 26;
    let x = (W - total) / 2;
    f.forEach((i, j) => {
      const k = resorte(inv(t, 26.2 + i * NEGRA / 2, 26.2 + i * NEGRA / 2 + .7));
      const y = 1050 + fi * 136;
      if (k > 0){
        const giro = [-.07, .05, .04, -.06, -.04, .07][i];
        ctx.save();
        const w = anchos[j], h = 100;
        ctx.translate(x + w / 2, y); ctx.rotate(giro); ctx.scale(k, k);
        rr(-w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = i === 5 ? AMBAR : BLANCO; ctx.fill();
        puntoSello(-w / 2 + 42, 0, 18, AZUL);
        fuente(700, 48, TXT, false); ctx.fillStyle = TINTA; ctx.textBaseline = 'middle';
        ctx.fillText(PEST[i], -w / 2 + 76, 3);
        ctx.restore();
      }
      x += anchos[j] + 26;
    });
  });
  // la mascota, que salta una vez
  const km = inv(t, 27.0, 27.9);
  if (km > 0){
    const mw = 360, mh = mw * IMG.sobre.height / IMG.sobre.width;
    const y = 1430 + (1 - sale5(km)) * 600 - Math.sin(clamp((t - 27.5) / .6, 0, 1) * Math.PI) * 40;
    ctx.save(); ctx.translate(850, y); ctx.rotate(.08 * (1 - sale(km)));
    ctx.drawImage(IMG.sobre, -mw / 2, 0, mw, mh); ctx.restore();
  }
  // el contacto
  const kc = sale(inv(t, 27.5, 28.1));
  if (kc > 0){
    ctx.save(); ctx.globalAlpha = kc; const dy = (1 - kc) * 24;
    fuente(500, 40, TXT, false); ctx.fillStyle = BLANCO; ctx.fillText('¿Dudas? Escribinos', 76, 1560 + dy);
    fuente(800, 96, TIT, true); ctx.fillStyle = AMBAR; ctx.fillText('341 250-6451', 76, 1665 + dy);
    fuente(500, 36, TXT, false); ctx.fillStyle = CEL; ctx.fillText('clicketerno.com.ar', 76, 1735 + dy);
    ctx.restore();
  }
}

/* un destello blanco cortito en el golpe del compás 6 (el giro) */
function destello(t){
  const k = 1 - inv(t, 15.0, 15.16);
  if (t >= 15.0 && k > 0){ ctx.fillStyle = `rgba(255,255,255,${.5 * k})`; ctx.fillRect(0, 0, W, H); }
}

async function dibujar(t){
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = '0px';
  ctx.clearRect(0, 0, W, H);
  fondo(t);
  await dibujarCelular(t);
  titulos(t);
  destello(t);
  cierre(t);
  portada(t);
}

window.__listo = false; window.__dur = DUR; window.__fps = FPS;
window.pintar = t => dibujar(t);
(async () => {
  const c = document.getElementById('lienzo');
  c.width = W; c.height = H; ctx = c.getContext('2d');
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'img-panel/toques.js';
    s.onload = ok; s.onerror = () => no(new Error('falta img-panel/toques.js: corré capturar-panel.js')); document.head.appendChild(s); });
  IMG.logo = await cargar('../marca/logos/logo-blanco.png');
  IMG.sobre = await cargar('../marca/mascota/sobre-festejo.png');
  await document.fonts.load(`800 120px ${TIT}`);
  await document.fonts.load(`500 120px ${TIT}`);
  await document.fonts.load(`italic 400 120px ${SERIF}`);
  for (const p of [400, 500, 700]) await document.fonts.load(`${p} 36px ${TXT}`);
  await document.fonts.ready;
  if (!document.fonts.check(`800 120px ${TIT}`)) throw new Error('no cargó Bricolage');
  await dibujar(0);
  window.__listo = true;
})();
