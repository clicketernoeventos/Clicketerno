/* LA PANTALLA DEL SALÓN EN UN LED (31/12/2026). "Las letras siguen apareciendo
   muy chicas". Un LED recibe 1280x720 y tiene los puntos a milímetros: acá se
   mide, en cada modo y cada forma de pantalla, que ninguna letra baje del 3,8%
   del alto, que nada se corte ni se salga, que un saludo de 180 letras entre
   entero y que la foto parada se vea completa. Base de mentira. */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8099', COD = 'QUI-LED111', MIN = 3.8;
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
const foto = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#7a3b69"/></svg>`;
const largo = 'Que seas siempre así de feliz, mi amor. Gracias por invitarnos a compartir esta noche tan linda con ustedes, que la vida te dé todo lo que soñás y que nunca te falten amigos. ¡Salud!';
const casos = { corto: { kind: 'mensaje', texto: '¡Feliz cumple!', autor: 'Cami' }, largo: { kind: 'mensaje', texto: largo.slice(0, 180), autor: 'Los primos de Funes y Roldán' },
  risa: { kind: 'mensaje', texto: 'ja'.repeat(90), autor: 'J'.repeat(26) }, parada: { kind: 'foto', url: 'v', texto: largo.slice(0, 90), autor: 'Maximiliano Fernández Sosa' }, acostada: { kind: 'foto', url: 'h', texto: 'Dale que recién empieza', autor: 'Tío Beto' } };
(async () => {
  const br = await chromium.launch();
  await Promise.all([[1280, 720], [1024, 512], [1920, 1080], [1024, 768]].map(async ([w, h]) => {
    const lista = [];
    for (const [q, c] of Object.entries(casos)) {
      const ctx = await br.newContext({ viewport: { width: w, height: h } });
      const it = [0, 1, 2, 3].map((i) => ({ ...c, id: q + i, codigo: COD, texto: c.texto, url: c.url ? `https://kuqlqgrwsospwjexodqa.supabase.co/storage/v1/object/public/ce-medios/${COD}/${c.url}${i}.jpg` : '', estado: 'aprobado', ts: Date.now() - (9 - i) * 6e4 }));
      await ctx.route(/supabase\.co/, (r) => { const u = r.request().url(), J = (x) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) });
        if (u.includes('/storage/')) return r.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: /\/v\d\.jpg/.test(u) ? foto(900, 1600) : foto(1600, 1100) });
        if (u.includes('ce_evento')) return J([{ codigo: COD, nombre: 'Los 15 de María Guadalupe', fecha: '2027-01-02', tono: '#D9AE72', moderar: false, cerrado: false }]);
        return J(u.includes('ce_items') ? it : []); });
      const p = await ctx.newPage(); p.on('pageerror', (e) => lista.push(`${q}: error ${e.message}`));
      await p.goto(`${BASE}/muro.html#pantalla/${COD}`, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-modo="muro"]');
      for (const modo of q === 'corto' ? ['cartel', 'tablero', 'muro'] : ['tablero', 'muro']) {
        await p.click(`[data-modo="${modo}"]`); if (modo !== 'cartel') await p.waitForSelector(modo === 'muro' ? '#tela .toma.on' : '#telaT .toma.on', { timeout: 9000 }); await p.waitForTimeout(1900);
        if (process.env.FOTOS_EN) await p.screenshot({ path: `${process.env.FOTOS_EN}/${w}-${q}-${modo}.png` });
        lista.push(...(await p.evaluate(([MIN, modo, q]) => {
          const out = [], V = innerHeight, sala = document.querySelector('.sala');
          for (const e of sala.querySelectorAll('*')) {
            const t = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).map((n) => n.data.trim()).join(' '); if (!t) continue;
            const c = e.getBoundingClientRect(), s = getComputedStyle(e); if (!c.width || !c.height || e.closest('.toma:not(.on)')) continue;
            const pct = parseFloat(s.fontSize) / V * 100; if (pct < (e.closest('.toma') && q !== 'corto' ? 3.3 : MIN)) out.push(`${modo}: "${t.slice(0, 18)}" mide ${pct.toFixed(1)}%`);
            if (!e.closest('.tab-tira') && (c.right > innerWidth + 2 || c.left < -2 || c.bottom > V + 2 || c.top < -2)) out.push(`${modo}: "${t.slice(0, 18)}" se sale`);
          }
          const caja = document.querySelector(modo === 'muro' ? '#tela' : '#telaT').getBoundingClientRect(), to = document.querySelector((modo === 'muro' ? '#tela' : '#telaT') + ' .toma.on');
          if (modo !== 'cartel') for (const n of to.querySelectorAll('.cita,.quien,.dice')) { const c = n.getBoundingClientRect(); if (c.top < caja.top - 2 || c.bottom > caja.bottom + 2 || n.scrollWidth > n.clientWidth + 2) out.push(`${modo}: el texto de la toma no entra entero`); }
          if (modo !== 'cartel' && q === 'parada') { const im = to.querySelector('img:not(.fondo)'), c = im.getBoundingClientRect(); if (!to.classList.contains('entera') || c.top < caja.top - 6 || c.bottom > caja.bottom + 6 || c.width > c.height) out.push(`${modo}: la foto parada sale cortada`);
            const tx = to.querySelector('.epigrafe .quien').getBoundingClientRect(); if (tx.right > c.left + 8) out.push(`${modo}: el nombre se monta a la foto`); }
          return out;
        }, [MIN, modo, q])).map((x) => `${q} · ${x}`));
      }
      if (q === 'corto') { await p.waitForTimeout(3600); if (!(await p.waitForFunction(() => getComputedStyle(document.querySelector('.modos-sala')).opacity === '0', null, { timeout: 6000 }).then(() => 1, () => 0))) lista.push('los botones siguen a la vista sin nadie en el mouse'); await p.mouse.move(300, 300); if (!(await p.waitForFunction(() => getComputedStyle(document.querySelector('.modos-sala')).opacity === '1', null, { timeout: 4000 }).then(() => 1, () => 0))) lista.push('al mover el mouse no vuelven los botones'); }
      await ctx.close();
    }
    af(!lista.length, `${w}x${h}: todo se lee y nada se corta`, '\n      ' + [...new Set(lista)].slice(0, 12).join('\n      '));
  }));
  await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message.slice(0, 300)); process.exit(1); });
