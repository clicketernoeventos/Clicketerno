/* QUE SE ENTEREN DE QUE YA ESTÁN LAS FOTOS (pedido del dueño, 01/01/2027).
   Sin mail ni teléfono: recordatorio en el propio teléfono, link por WhatsApp,
   y con la página abierta aparece solo.  node pruebas/aviso_revelado.js */
const { chromium } = require('playwright'), fs = require('fs');
const B = 'http://127.0.0.1:8890', COD = 'QUI-AVISO1';
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok ? '' : ' → ' + String(d).slice(0, 300)}`); };
const IPH = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), errs = [];
  const abrir = async (o, yo) => {
    const ev = { codigo: COD, nombre: 'XV, de Ana', fecha: '2027-01-02', tono: '#A8C8EA', camara: true, cupo_fotos: 24, cerrado: !!o.cerrado, revelado: !!o.revelado, revela_en: o.hora || null }, x = { ev, camaras: 0, disparos: o.disparos || 0 };
    const c = await br.newContext({ viewport: { width: 390, height: 844 }, userAgent: o.ua || IPH, permissions: ['camera'], acceptDownloads: true, timezoneId: o.tz || 'America/Argentina/Buenos_Aires' });
    await c.route('https://calendar.google.com/**', (r) => r.fulfill({ body: 'ok' }));
    await c.route('**/*.supabase.co/**', (r) => { const u = r.request().url(); let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const J = (d, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(d) }), ya = ev.revelado || (ev.revela_en && new Date(ev.revela_en) <= new Date());
      if (/ce_evento_publico/.test(u)) return J(ev); if (/ce_mi_rollo/.test(u)) { x.camaras++; return J({ token: b.p_token, nombre: 'Ana', disparos: x.disparos, cupo: 24, camara: true, cerrado: ev.cerrado, revelado: !!ya, revela_en: ev.revela_en }); }
      const f = (i) => ({ id: i, ruta: `${COD}/t/${i}.jpg`, nombre: 'Tía' }); if (/ce_album_de/.test(u)) return ya ? J({ revelado: true, mias: b.p_token === 'tok' ? [f(1)] : [], todas: [f(1), f(2), f(3)], total_fotos: 3, total_invitados: 2 }) : J({ message: 'no' }, 403);
      if (/object\/sign\//.test(u) && r.request().method() === 'POST') return J((b.paths || []).map((p) => ({ path: p, signedURL: '/object/sign/ce-rollos/' + p + '?token=x' }))); if (/\.jpg/.test(u)) return r.fulfill({ contentType: 'image/jpeg', body: JPG }); return J([]); });
    if (yo) await c.addInitScript(([k, t]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ token: 'tok', nombre: 'Ana', terminado: t })); }, ['ce:rollo:' + COD, !!o.termino]);
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(B + '/rollo.html?e=' + COD); return { c, p, x };
  };
  const HORA = new Date(Date.now() + 864e5 * 2); HORA.setUTCHours(15, 0, 0, 0); const Z = HORA.toISOString().replace(/[-:]|\.\d{3}/g, '');
  await Promise.all([
    (async () => { const { c, p } = await abrir({ hora: HORA.toISOString(), termino: 1, disparos: 5, tz: 'Europe/Madrid' }, 1); await p.waitForSelector('#agendar'); const t = await p.innerText('.avisame'); af(/12:00/.test(t), 'dice el día y la hora de la fiesta, aunque el teléfono tenga otra hora', t);
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('#agendar')]), i = fs.readFileSync(await d.path(), 'utf8'); af(i.includes('DTSTART:' + Z) && i.includes('BEGIN:VALARM') && i.includes('TRIGGER:PT0M') && i.includes('/rollo?e=' + COD) && i.includes('XV\\, de Ana'), 'iPhone: el recordatorio suena a esa hora y trae el link', i);
      const w = decodeURIComponent(await p.getAttribute('#guardarLink', 'href')); af(/^https:\/\/wa\.me\/\?text=/.test(w) && w.includes('/rollo?e=' + COD) && /12:00/.test(w), 'el link se lo puede guardar por WhatsApp', w); if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO, fullPage: true }); await c.close(); })(),
    (async () => { const { c, p } = await abrir({ hora: HORA.toISOString(), disparos: 24, ua: AND }, 1); await p.waitForSelector('#agendar'); const [q] = await Promise.all([c.waitForEvent('page'), p.click('#agendar')]); await q.waitForLoadState().catch(() => {}); af(q.url().includes('calendar.google.com') && decodeURIComponent(q.url()).includes(`dates=${Z}/`), 'Android: abre el calendario con todo puesto', q.url()); await c.close(); })(),
    (async () => { const { c, p } = await abrir({ cerrado: 1, hora: HORA.toISOString() }, 1); af(await p.waitForSelector('#agendar', { timeout: 8000 }).then(() => 1, () => 0), 'con la cámara ya cerrada también lo ofrece'); await c.close(); })(),
    (async () => { const { c, p } = await abrir({ disparos: 24 }, 1); await p.waitForSelector('#guardarLink'); af(!(await p.$('#agendar')), 'sin hora puesta no promete un aviso: solo el link'); await c.close(); })(),
    (async () => { const { c, p } = await abrir({ hora: new Date(Date.now() + 9000).toISOString(), disparos: 24 }, 1); await p.waitForSelector('#cuenta'); const ok = await p.waitForFunction(() => /^¡Ya están las fotos!/.test(document.title), null, { timeout: 20000 }).then(() => 1, () => 0); af(ok, 'con la página abierta, a la hora aparece solo y lo dice la pestaña', await p.title()); await c.close(); })(),
    (async () => { const { c, p, x } = await abrir({ disparos: 24 }, 1); await p.waitForSelector('#guardarLink'); x.ev.revelado = true; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))); const ok = await p.waitForFunction(() => /^¡Ya están/.test(document.title), null, { timeout: 4000 }).then(() => 1, () => 0); af(ok, 'si vuelve a la pestaña después del revelado, lo ve en el acto'); await c.close(); })(),
    (async () => { const { c, p, x } = await abrir({ revelado: 1 }); const ok = await p.waitForSelector('#grillaTodas figure', { timeout: 40000 }).then(() => 1, () => 0); af(ok && await p.locator('#grillaTodas figure').count() === 3 && await p.isVisible('#grillaTodas') && !(await p.isVisible('.tabs')) && !x.camaras && !(await p.$('#nombreG')), 'entra desde otro teléfono ya revelado: va al álbum, no le ofrece una cámara', `${ok} ${x.camaras} ${(await p.innerText('body')).slice(0, 200)}`); await c.close(); })(),
    (async () => { const { c, p } = await abrir({}); af(await p.waitForSelector('#nombreG', { timeout: 8000 }).then(() => 1, () => 0), 'y antes del revelado el que llega nuevo agarra su cámara, como siempre'); await c.close(); })(),
  ]);
  af(!errs.length, 'sin errores', errs.join(' | ')); await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
