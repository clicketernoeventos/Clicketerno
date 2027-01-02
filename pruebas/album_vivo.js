/* EL ÁLBUM EN VIVO: las fotos del rollo se ven a medida que las sacan (pedido
   del primer cliente, 02/01/2027). Nadie pierde la cámara, el que mira se entera
   de las nuevas, a la hora queda solo el álbum, y el link para mirar.
   node pruebas/album_vivo.js   (FOTOS=carpeta saca capturas) */
const { chromium } = require('playwright');
const B = 'http://127.0.0.1:8890', COD = 'QUI-VIVO11', F = process.env.FOTOS;
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok ? '' : ' → ' + String(d).slice(0, 300)}`); };
const MAN = new Date(Date.now() + 864e5).toISOString();
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), errs = [];
  const fiesta = (o = {}) => ({ ev: { codigo: COD, nombre: 'Los 15 de Ana', fecha: '2027-01-02', tipo: 'XV', vence: '2027-04-02', tono: '#A8C8EA', camara: true, cupo_fotos: 24, cerrado: false, revelado: true, revela_en: MAN, ...o }, rollos: new Map(), fotos: [], patch: [], cae: false });
  const tel = async (bd, yo) => {
    const c = await br.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'], timezoneId: 'America/Argentina/Buenos_Aires' });
    await c.route('**/*.supabase.co/**', (r) => { if (bd.cae) return r.abort(); const q = r.request(), u = q.url(); let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch (e) {}
      const J = (d, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(d) }), ya = () => !!(bd.ev.revelado || (bd.ev.revela_en && new Date(bd.ev.revela_en) <= new Date()));
      if (/ce_evento_publico/.test(u)) return J(bd.ev);
      if (/ce_mi_rollo/.test(u)) { const x = bd.rollos.get(b.p_token) || { n: 0, nombre: b.p_nombre }; bd.rollos.set(b.p_token, x); return J({ token: b.p_token, nombre: x.nombre, disparos: x.n, cupo: 24, camara: true, cerrado: bd.ev.cerrado, revelado: ya(), revela_en: bd.ev.revela_en }); }
      if (/ce_tomar_foto/.test(u)) { const x = bd.rollos.get(b.p_token); x.n++; bd.fotos.unshift({ id: b.p_ruta, ruta: b.p_ruta, token: b.p_token, nombre: x.nombre }); return J({ restantes: 24 - x.n }); }
      if (/ce_album_(de|mas)/.test(u) && !ya()) return J({ message: 'Todavía no se reveló' }, 403);
      if (/ce_album_mas/.test(u)) return J(bd.fotos.slice(b.p_desde, b.p_desde + b.p_cuanto));
      if (/ce_album_de/.test(u)) return J({ revelado: true, mias: bd.fotos.filter((f) => f.token === b.p_token), todas: bd.fotos.slice(0, 400), total_fotos: bd.fotos.length, total_invitados: bd.rollos.size });
      if (/\/ce_eventos/.test(u)) { if (q.method() === 'PATCH') { bd.patch.push(b); Object.assign(bd.ev, b); return J([bd.ev]); } return J([bd.ev]); }
      if (/ce_quien_soy/.test(u)) return J({ llego_la_clave: true, es_maestra: false, puede_editar: true }); if (/ce_camara_stats/.test(u)) return J({ fotos: bd.fotos.length, invitados: bd.rollos.size });
      if (/object\/sign\//.test(u) && q.method() === 'POST') return J((b.paths || []).map((p) => ({ path: p, signedURL: '/object/sign/ce-rollos/' + p + '?token=x' })));
      if (q.method() === 'GET' && /\.jpg/.test(u)) return r.fulfill({ contentType: 'image/jpeg', body: JPG }); return J([]); });
    if (yo) { bd.rollos.set(yo.token, { n: yo.n || 0, nombre: yo.nombre }); await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, ['ce:rollo:' + COD, JSON.stringify(yo)]); }
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); return { c, p };
  };
  const ve = (p, s, t = 12000) => p.waitForSelector(s, { timeout: t }).then(() => true, () => false), volver = (p) => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  const foto = (bd, i) => bd.fotos.unshift({ id: 'f' + i, ruta: `${COD}/otro/${i}.jpg`, token: 'otro', nombre: 'Tía' });
  const R = B + '/rollo.html?e=' + COD;
  await Promise.all([
    (async () => { const bd = fiesta(), { c, p } = await tel(bd); foto(bd, 1); await p.goto(R); af(await ve(p, '#nombreG'), 'el que llega agarra su cámara, no va al álbum'); af(!/hasta que se revele/.test(await p.innerText('#app')), 'no le promete que nadie las ve'); if (F) await p.screenshot({ path: F + '/v1.png' });
      await p.fill('#nombreG', 'Beto'); await p.click('#entrar'); af(await ve(p, '#disparo') && await ve(p, '#verAlbum'), 'tiene la cámara y el botón de las fotos'); await p.waitForTimeout(2500); if (F) await p.screenshot({ path: F + '/v2.png' });
      const t = await p.innerText('#pieCamara'); af(/álbum/.test(t), 'la cámara dice que van al álbum', t);
      await p.click('#disparo'); await p.waitForFunction(() => document.querySelector('#cRestan').textContent === '23', null, { timeout: 12000 }); for (let k = 0; k < 40 && bd.fotos.length < 2; k++) await p.waitForTimeout(250);
      await p.waitForTimeout(1500); await p.click('#verAlbum'); af(await ve(p, '#grillaTodas figure') && await p.locator('#grillaTodas figure').count() === 2 && !(await p.$('.cuarto')), 'la foto recién sacada ya está en el álbum, sin esperar ni show', bd.fotos.length); await p.waitForTimeout(1500); if (F) await p.screenshot({ path: F + '/v3.png' });
      const s = await p.innerText('#seguirSacando').catch(() => ''); af(/23/.test(s), 'le dice cuántas le quedan', s); await p.click('#seguirSacando'); af(await ve(p, '#disparo') && await p.innerText('#cRestan') === '23', 'y vuelve a la cámara con las que tenía');
      await p.click('#salirCam'); af(await ve(p, '#pausa #verAlbum') && !(await p.$('#agendar')), 'en pausa también puede ver las fotos, sin recordatorio de un revelado que ya pasó');
      await p.click('#termine'); af(await ve(p, '#seguirSacando'), 'si dijo "ya terminé" va al álbum y se puede arrepentir'); await p.click('#seguirSacando'); af(await ve(p, '#disparo'), 'y se arrepiente'); await c.close(); })(),
    (async () => { const bd = fiesta(), { c, p } = await tel(bd, { token: 'tok', nombre: 'Ana', n: 24 }); foto(bd, 1); await p.goto(R); af(await ve(p, '#grillaTodas figure') && !(await p.$('#seguirSacando')), 'sin fotos para sacar: álbum, y no le ofrece seguir');
      await p.waitForTimeout(500); foto(bd, 2); await volver(p); af(await ve(p, '#hayNuevas', 6000), 'el que está mirando se entera de que hay nuevas'); if (F) await p.screenshot({ path: F + '/v4.png' }); await p.click('#hayNuevas'); await p.waitForFunction(() => document.querySelectorAll('#grillaTodas figure').length === 2, null, { timeout: 9000 }).catch(() => {}); af(await p.locator('#grillaTodas figure').count() === 2 && !(await p.$('#hayNuevas')), 'y las ve al tocar');
      bd.ev.revelado = false; await volver(p); af(await ve(p, '#cuenta', 8000), 'si lo apagan, vuelve a esperar el revelado', await p.innerText('#app')); await c.close(); })(),
    (async () => { const bd = fiesta({ revelado: false }), { c, p } = await tel(bd, { token: 'tok', nombre: 'Ana', n: 3 }); await p.goto(R); await ve(p, '#disparo'); af(!(await p.$('#verAlbum')), 'sin prenderlo, el rollo es el de siempre'); bd.ev.revelado = true; af(await ve(p, '#verAlbum', 26000) && await p.$('#disparo') && await p.innerText('#cRestan') === '21', 'lo prenden en plena fiesta: aparece el botón y no pierde la cámara');
      bd.ev.revela_en = new Date(Date.now() - 1000).toISOString(); foto(bd, 9); af(await p.waitForFunction(() => /^¡Ya están/.test(document.title), null, { timeout: 26000 }).then(() => 1, () => 0), 'cuando llega la hora queda el álbum solo'); await c.close(); })(),
    (async () => { const bd = fiesta(), { c, p } = await tel(bd, { token: 'tok', nombre: 'Ana', n: 3 }); await p.goto(R); await ve(p, '#disparo'); await p.waitForTimeout(800); bd.cae = true; await p.reload(); af(await ve(p, '#disparo', 14000) && await p.innerText('#cRestan') === '21', 'sin señal, entra igual a su cámara'); await c.close(); })(),
    (async () => { const bd = fiesta({ revela_en: null }), { c, p } = await tel(bd, { token: 'tok', nombre: 'Ana', n: 3 }); foto(bd, 1); await p.goto(R); af(await ve(p, '#grillaMias', 30000) && !(await p.$('#disparo')) && !(await p.$('#seguirSacando')), 'revelado del todo: sin cámara, como siempre'); await c.close(); })(),
    (async () => { const bd = fiesta(), { c, p } = await tel(bd); foto(bd, 1); await p.goto(R + '&ver=1'); af(await ve(p, '#grillaTodas figure') && !(await p.$('#seguirSacando')) && !bd.rollos.size, 'el link para mirar va derecho a las fotos, sin nombre ni rollo'); foto(bd, 2); await volver(p); af(await ve(p, '#hayNuevas', 6000), 'y también se entera de las nuevas'); await c.close(); })(),
    (async () => { const bd = fiesta({ revelado: false }), { c, p } = await tel(bd); foto(bd, 1); await p.goto(R + '&ver=1'); await p.waitForTimeout(2500); const t = await p.innerText('#app'); af(/Acá van a estar las fotos/i.test(t) && !/nombre/i.test(t), 'antes de tiempo, el link lo dice', t); if (F) await p.screenshot({ path: F + '/v5.png' }); bd.ev.revelado = true; await volver(p); af(await ve(p, '#grillaTodas figure'), 'y aparecen solas'); await c.close(); })(),
    (async () => { const bd = fiesta({ revelado: false }), { c, p } = await tel(bd); await p.goto(`${B}/panel.html#entrar/${COD}/abc123`); af(await ve(p, `[href="#envivo/${COD}"]`), 'panel: está la opción', await p.innerText('body')); await p.click(`[href="#envivo/${COD}"]`); await ve(p, '#si'); if (F) await p.screenshot({ path: F + '/v6.png', fullPage: true }); await p.click('#si'); await ve(p, `[href="#qr/${COD}"]`);
      af(bd.patch.some((x) => x.revelado === true && x.revela_en === MAN), 'panel: lo prende sin perder la hora', JSON.stringify(bd.patch)); af(await ve(p, `[href="#qr/${COD}"]`) && !(await p.$(`[href="#revelar/${COD}"]`)), 'panel: el QR sigue a mano'); await p.waitForTimeout(600); if (F) await p.screenshot({ path: F + '/v7.png', fullPage: true });
      await p.click(`[href="#link/${COD}"]`); await ve(p, '#cop'); const w = decodeURIComponent(await p.locator('a.btn').first().getAttribute('href')); af(w.includes(`/rollo?e=${COD}&ver=1`) && /2 de abril/.test(w), 'panel: el mensaje con el link de las fotos y hasta cuándo', w); if (F) await p.screenshot({ path: F + '/v8.png', fullPage: true });
      await p.goto(`${B}/panel.html#envivo/${COD}`); await ve(p, '#si'); await p.click('#si'); await ve(p, `[href="#revelar/${COD}"]`); af(bd.ev.revelado === false && bd.ev.revela_en === MAN, 'panel: se apaga'); await p.click(`[href="#revelar/${COD}"]`); await ve(p, '#si'); await p.click('#si'); await p.waitForTimeout(1200); af(bd.ev.revelado === true && bd.ev.revela_en === null, 'panel: "revelar ahora" es del todo, no en vivo', JSON.stringify(bd.ev)); await c.close(); })(),
  ]);
  af(!errs.length, 'sin errores', errs.join(' | ')); await br.close(); console.log(fallas ? `\nFALLARON ${fallas}` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('✗ se cortó: ' + e.message); process.exit(1); });
