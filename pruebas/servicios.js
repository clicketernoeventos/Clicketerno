/* ═══════════════════════════════════════════════════════════════
   LAS MUESTRAS DE LA PÁGINA PÚBLICA, ANDANDO

   Reescrita el 02/12/2026 para la página nueva (la del tendedero y la
   línea de servicios). Lo que el dueño pidió entonces: "aceitá las
   muestras de todo, que funcione todo perfecto". Lo mismo que cuidaba
   la versión anterior, con las piezas de ahora:

   · El tendedero de modelos, en un teléfono, se DESLIZA: la primera
     tarjeta entra entera, la siguiente asoma (un carrusel que no asoma
     nada parece una tarjeta sola y nadie lo desliza), y deslizar NO
     da vuelta ni abre ninguna.
   · Cada demostración (Lola, el muro, el rollo) abre en el visor la app
     de verdad, no un 404, y al cerrar el marco se APAGA: dejarlo
     prendido es una demostración corriendo abajo de la página toda la
     visita.
   · La invitación de Lola no baja hasta que se la ve: en 4G, un marco
     más en la carga inicial frena la página entera.
   · Sin JavaScript, cada "Probar la demostración" sigue siendo un link
     que lleva a la demostración.
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8099';
const TELEFONO = { width: 390, height: 844 };

const fallas = [];
const mal = (m) => { fallas.push(m); console.log('  ✗ ' + m); };
const bien = (m) => console.log('  ✓ ' + m);
const titulo = (t) => console.log('\n─── ' + t + ' ───');

async function abrir(browser, opciones = {}) {
  const ctx = await browser.newContext({
    viewport: TELEFONO, isMobile: true, hasTouch: true, ...opciones,
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  return { ctx, p, errs };
}

(async () => {
  const browser = await chromium.launch();

  titulo('el tendedero de modelos, en un teléfono');
  {
    const { ctx, p, errs } = await abrir(browser);
    await p.evaluate(() => document.getElementById('tendal').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(2500);
    const g = await p.evaluate(() => {
      const c = document.querySelector('#tendal .cuerda');
      const ts = [...document.querySelectorAll('#tendal .colgante')].map((e) => e.getBoundingClientRect());
      return c && { desliza: c.scrollWidth > c.clientWidth + 4, n: ts.length,
        primera: ts[0] && [ts[0].left, ts[0].right], segunda: ts[1] && ts[1].left, ancho: innerWidth };
    });
    if (!g || !g.n) mal('el tendedero no tiene tarjetas');
    else {
      if (g.n > 1 && !g.desliza) mal('las tarjetas no se deslizan de costado');
      else bien(`${g.n} tarjetas en una guirnalda que se desliza`);
      if (g.primera[0] < -1 || g.primera[1] > g.ancho + 1) mal(`la primera tarjeta no entra entera (${g.primera.map(Math.round)})`);
      else bien('la primera tarjeta entra entera');
      if (g.n > 1 && !(g.segunda < g.ancho)) mal('la segunda tarjeta no asoma: parece una sola');
      else if (g.n > 1) bien('la segunda asoma');
    }
    /* deslizar con el dedo no la da vuelta */
    const cara = await p.$('#tendal .cara');
    if (cara) {
      const b = await cara.boundingBox();
      const cdp = await ctx.newCDPSession(p);
      const toque = (type, x) => cdp.send('Input.dispatchTouchEvent',
        { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: b.y + b.height / 2 }] });
      await toque('touchStart', b.x + b.width * 0.8);
      for (let k = 1; k <= 8; k++) await toque('touchMove', b.x + b.width * 0.8 - k * 25);
      await toque('touchEnd', 0);
      await p.waitForTimeout(900);
      const dadas = await p.$$eval('#tendal .tarjeta.dada', (n) => n.length);
      if (dadas) mal('deslizar dio vuelta una tarjeta');
      else bien('deslizar no da vuelta ninguna');
      /* y tocarla sí */
      await cara.tap();
      await p.waitForTimeout(1200);
      if (!(await p.$$eval('#tendal .tarjeta.dada', (n) => n.length))) mal('tocar una tarjeta no la da vuelta');
      else bien('tocarla la da vuelta');
    }
    if (errs.length) mal('errores JS: ' + errs[0]);
    await ctx.close();
  }

  titulo('cada demostración abre la app de verdad y se apaga al cerrar');
  {
    const { ctx, p, errs } = await abrir(browser);
    const no404 = [];
    p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) no404.push(r.status() + ' ' + r.url()); });
    const lolaAntes = await p.$eval('#pzMarco', (m) => m.getAttribute('src') || '');
    if (lolaAntes) mal('la invitación de Lola baja antes de que se la vea');
    else bien('la invitación de Lola espera a que se la vea');
    for (const [d, debe] of [['lola15/', /lola15/], ['muro?demo=1', /muro/], ['rollo?demo=1', /rollo/]]) {
      const sel = `[data-abrir-demo="${d}"]`;
      if (!(await p.locator(sel).count())) { mal(`falta el botón de ${d}`); continue; }
      await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel);
      await p.waitForTimeout(1200);
      await p.locator(sel).first().tap();
      await p.waitForTimeout(4500);
      const st = await p.evaluate(() => {
        const f = document.getElementById('marcoV');
        let titulo = '', texto = 0;
        try { titulo = f.contentDocument.title; texto = f.contentDocument.body.innerText.trim().length; } catch (e) {}
        return { abierto: document.getElementById('visor').classList.contains('abierto'), src: f.getAttribute('src'), titulo, texto };
      });
      if (!st.abierto) { mal(`${d}: tocar no abre el visor`); continue; }
      if (!debe.test(st.src || '')) mal(`${d}: el visor cargó ${st.src}`);
      else if (!st.texto) mal(`${d}: el visor quedó en blanco`);
      else bien(`${d} abre «${st.titulo}»`);
      await p.locator('#cerrarV').tap();
      await p.waitForTimeout(900);
      const quedo = await p.$eval('#marcoV', (f) => f.getAttribute('src'));
      if (quedo) mal(`${d}: al cerrar, el marco sigue prendido (${quedo})`);
      else bien(`${d}: al cerrar se apaga`);
    }
    if (no404.length) mal('algo da error: ' + no404.slice(0, 3).join(' · '));
    else bien('nada da 404');
    if (errs.length) mal('errores JS: ' + errs[0]);
    await ctx.close();
  }

  titulo('sin JavaScript las demostraciones siguen siendo links');
  {
    const { ctx, p } = await abrir(browser, { javaScriptEnabled: false });
    const ls = await p.$$eval('[data-abrir-demo]', (n) => n.map((e) => [e.tagName, e.getAttribute('href')]));
    if (!ls.length) mal('no hay demostraciones');
    for (const [tag, h] of ls) {
      if (tag !== 'A' || !h) { mal(`una demostración es un ${tag} sin link`); continue; }
      const r = await p.request.get(BASE + '/' + h.split('?')[0]);
      if (!r.ok()) mal(`${h} da ${r.status()}`);
      else bien(`${h} lleva a la demostración`);
    }
    await ctx.close();
  }

  await browser.close();
  console.log(fallas.length ? `\n${fallas.length} FALLAS` : '\nTODO OK');
  process.exit(fallas.length ? 1 : 0);
})().catch((e) => { console.log('SE CORTÓ: ' + e.message); process.exit(1); });
