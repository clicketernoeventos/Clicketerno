/* EL FLYER DE LA TRASNOCHE DE EMMA (video vertical 1080x1920 e imagen).
   Para los invitados que llegan a las 00:00: va por WhatsApp, sin link.
   Usa la propia entrada de `emma15/` (la bola, el estallido, el cromo y la
   cordillera) con un reloj de mentira, y la saca cuadro por cuadro.
     python3 pruebas/servidor.py 8099 &
     node flyer/emma-trasnoche/armar.js <carpeta-de-salida> [segundo]
   Con `segundo` saca un solo cuadro, para mirar. No escribe nada en el repo. */
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const SAL = process.argv[2], UNO = process.argv[3], FPS = 30, DURA = 16, TOTAL = FPS * DURA, CUADROS = path.join(SAL, 'cuadros');
if (!SAL) { console.log('falta la carpeta de salida'); process.exit(1); }
fs.mkdirSync(CUADROS, { recursive: true });

const CSS = `
#sonido,.toca{display:none!important}
.nieve{display:none!important}
#sobre .tapa{display:block;padding:0;width:540px;text-align:center;animation:none!important;opacity:1!important}
#sobre .golpes span{white-space:nowrap}
.fx{position:absolute;left:0;right:0;opacity:0}
#sobre .tapa .goo{position:absolute;left:44px;right:44px;top:218px;padding:0;opacity:0}
#sobre.va .goo .a{animation:none!important;--luz:0}
#sobre .fx.mini,#sobre .fx .mini{background:none;margin:0;padding:0;font-size:15px;color:#D9DCE0}
#bola2{position:absolute;left:60px;top:-90px;width:420px;height:420px}
#hilo2{position:absolute;left:50%;top:0;width:1px;height:42px;background:#C6CACF}
#hora{font:900 124px/1.1 Unbounded;letter-spacing:-.06em}
.gr{font:900 27px/1.2 Unbounded;color:#F4F5F6}
.ch{font:500 19px/1.35 'Space Grotesk';color:#D9DCE0}
#sierra{position:absolute;left:0;right:0;bottom:0;height:345px;opacity:0}
#sierra canvas{position:absolute;left:0;top:0;width:100%;height:100%}
#sierra #lg{top:auto;bottom:0;height:24%}
/* su propio fondo: un puntito de luz detrás se leía como un punto final */
#sobre #f1.fx,#sobre #f2.fx{left:92px;right:92px;background:#000}
#f4,#f5{left:52px;right:52px;background:#000}
.pl{display:inline-block;background:#F4F5F6;color:#08090A;font:italic 900 19px/1 Unbounded;text-transform:uppercase;padding:11px 16px;transform:rotate(-2deg)}`;
const TAPA = `
<div id="sierra"><canvas id="ca"></canvas><canvas id="cb"></canvas><canvas id="lg"></canvas></div>
<div class="fx" id="f0" style="top:0;height:330px"><i id="hilo2"></i><canvas id="bola2"></canvas></div>
<div class="goo" id="nom"><span class="a elNom cromo">Emma</span></div>
<p class="fx mini" id="f1" style="top:326px">Mis 15 · La noche recién empieza</p>
<p class="fx mini" id="f2" style="top:378px">Te espero a bailar desde las</p>
<div class="fx" id="f3" style="top:394px"><span id="hora" class="cromo">00:00</span></div>
<div class="fx" id="f4" style="top:540px"><p class="gr">Sábado 13 de marzo</p><p class="ch">Trasnoche: ya es la madrugada del domingo 14</p></div>
<div class="fx" id="f5" style="top:626px"><p class="gr">BEC</p><p class="ch">España 415, San Carlos de Bariloche</p></div>
<div class="fx" id="f6" style="top:712px"><span class="pl">Elegante sport</span></div>`;

async function abrir(b) {
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERROR', e.message));
  await p.addInitScript(() => { window.__t = 0; window.__cola = []; performance.now = () => window.__t; window.requestAnimationFrame = f => window.__cola.push(f); });
  await p.goto('http://localhost:8099/emma15/'); await p.evaluate(() => document.fonts.ready);
  await p.addStyleTag({ content: CSS });
  await p.evaluate(async html => {
    $('.tapa').innerHTML = html;
    await Promise.all(['900 40px Unbounded', '500 19px "Space Grotesk"', '500 15px "IBM Plex Mono"'].map(f => document.fonts.load(f)));
    $('.golpes').innerHTML = '<span class="cromo" style="--s:15">Sábado</span><span class="cromo" style="--s:23">13.03</span><span class="cromo" style="--s:21">00:00</span>';
    ajustarNombre();
    tramar($('#ca'), luzCerro(PICOS_A, pisoA, .5, 4.4), 1.6, pisoA); tramar($('#cb'), luzCerro(PICOS_B, pisoB, 1, 2.5), 1.6, pisoB); tramar($('#lg'), luzLago, 2, () => 0);
    const s = $('#sobre'); s.classList.remove('espera'); s.classList.add('va'); ESTALLIDO();
    const e01 = v => Math.max(0, Math.min(1, v)), sale = v => 1 - Math.pow(1 - e01(v), 3);
    window.cuadro = t => {
      window.__t = t * 1000; const c = window.__cola; window.__cola = []; c.forEach(f => f(window.__t));
      document.getAnimations().forEach(a => { a.pause(); a.currentTime = t * 1000; });
      $('#nom').style.opacity = e01((t - 5.75) / .4);
      $('#nom .a').style.setProperty('--luz', 100 * e01((t - 6.3) / 1.5));
      $('#sierra').style.opacity = e01((t - 6.2) / 1); $('#sierra').style.transform = 'translateY(' + 120 * (1 - sale((t - 6.2) / 1.6)) + 'px)';
      const k = sale((t - 6.6) / 1); $('#f0').style.opacity = e01((t - 6.6) / .2); $('#f0').style.transform = 'translateY(' + -230 * (1 - k) + 'px)';
      if (t > 6.5) BOLA($('#bola2'), t * 1.1, 420, 20, 40);
      [['#f1', 7], ['#f2', 7.5], ['#f4', 8.7], ['#f5', 9.2], ['#f6', 9.7]].forEach(([q, d]) => { const n = $(q), v = sale((t - d) / .55); n.style.opacity = v; n.style.transform = 'translateY(' + 26 * (1 - v) + 'px)'; });
      const h = sale((t - 7.9) / .3); $('#f3').style.opacity = e01((t - 7.9) / .08); $('#f3').style.transform = 'scale(' + (1 + 1.6 * (1 - h)) + ')';
      $('#hora').style.setProperty('--luz', 100 * (t < 10.6 ? e01((t - 8.3) / 1.3) : e01((t - 11.2) / 1.4)));
    };
  }, TAPA);
  return p;
}
(async () => {
  const b = await chromium.launch();
  if (UNO) { const p = await abrir(b); await p.evaluate(u => { for (let i = 0; i <= u * 30; i++) cuadro(i / 30); }, +UNO); await p.screenshot({ path: path.join(SAL, 'uno-' + UNO + '.png') }); await b.close(); return; }
  const N = 3;
  await Promise.all(Array.from({ length: N }, async (_, w) => {
    const p = await abrir(b), a = Math.floor(TOTAL * w / N), z = Math.floor(TOTAL * (w + 1) / N);
    await p.evaluate(a => { for (let i = 0; i < a; i++) cuadro(i / 30); }, a);
    for (let i = a; i < z; i++) { await p.evaluate(i => cuadro(i / 30), i); await p.screenshot({ path: path.join(CUADROS, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 95 }); }
    if (w === N - 1) await p.screenshot({ path: path.join(SAL, 'emma-trasnoche.png') });
  }));
  /* los golpes: los mismos de la entrada, más uno cuando cae la hora */
  const p = await abrir(b);
  const pcm = await p.evaluate(async () => { const C = new OfflineAudioContext(2, 48000 * 8, 48000); SONIDO._.armar(C); SONIDO._.intro(0); const B = await C.startRendering();
    const o = new Float32Array(B.length * 2); for (let c = 0; c < 2; c++) { const d = B.getChannelData(c); for (let i = 0; i < d.length; i++) o[i * 2 + c] = d[i]; }
    const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
  await b.close();
  fs.writeFileSync(path.join(SAL, 'golpes.raw'), Buffer.from(pcm, 'base64'));
  /* el primer golpe de la canción (0,6 s) cae con el estallido (4,3 s) */
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', path.join(CUADROS, '%04d.jpg'), '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', path.join(SAL, 'golpes.raw'),
    '-i', path.join(__dirname, '../../emma15/musica.m4a'), '-filter_complex',
    '[1]afade=t=out:st=7:d=0.9,volume=0.9[g];[2]aresample=48000,aformat=channel_layouts=stereo,adelay=3700|3700,volume=0.85[m];[g][m]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.93,atrim=0:' + DURA + ',afade=t=out:st=14.6:d=1.4[a]',
    '-map', '0:v', '-map', '[a]', '-t', String(DURA), '-c:v', 'libx264', '-crf', '22', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', path.join(SAL, 'emma-trasnoche.mp4')]);
})();
