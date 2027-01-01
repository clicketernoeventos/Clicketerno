/* ═══════════════════════════════════════════════════════════════
   EL ÁLBUM DE UNA FIESTA GRANDE

   Cien invitados con 24 fotos son 2.400. Lo que se mide:
     · entrar cuando la base dice "muchas cámaras juntas": espera sola y
       no abre dos cámaras
     · bajando, se llega hasta la ÚLTIMA foto, sin repetir ni saltear, y
       sin firmar 800 direcciones de un saque
     · si se corta la señal en el medio, deja seguir
     · con la base sin sql/album.sql anda igual y dice qué muestra
     · la descarga grande sale en partes y entre todas están todas
       (el rollo y el muro, con los saludos de voz)
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright'); const fs = require('fs'); const JSZip = require('../lib/jszip.min.js');
const BASE = 'http://127.0.0.1:8890', COD = 'QUI-GRANDE'; const N = 930;
let fallas = 0; const af = (ok, q, d = '') => { if (!ok) fallas++; console.log(`  ${ok ? '✓' : '✗'} ${q}${ok || d === '' ? '' : ' → ' + d}`); };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==', 'base64');
const todas = Array.from({ length: N }, (_, i) => ({ id: 'f' + i, ruta: `${COD}/tok${i % 90}/${i}.jpg`, ts: N - i, nombre: 'Inv ' + (i % 90), mia: false }));
const muro = Array.from({ length: 40 }, (_, i) => ({ id: 'm' + i, codigo: COD, kind: i < 34 ? 'foto' : 'audio', autor: 'Ana', texto: null, estado: 'aprobado', ts: i + 1,
  url: `https://kuqlqgrwsospwjexodqa.supabase.co/storage/v1/object/public/ce-medios/${COD}/m${i}.${i < 34 ? 'jpg' : 'webm'}` }));
async function red(ctx, o = {}) {
  const x = { firmas: [], tokens: new Set(), entradas: 0, cortar: false };
  await ctx.route('**/kuqlqgrwsospwjexodqa.supabase.co/**', async (r) => {
    const q = r.request(), u = q.url(); let b = {}; try { b = JSON.parse(q.postData() || '{}'); } catch (e) {}
    const J = (v, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(v) }).catch(() => {});
    const ev = { codigo: COD, nombre: 'Fiesta grande', tono: '#D9AE72', camara: !o.muro, cerrado: false, revelado: !o.entrar, fecha: '2027-01-02', cupo_fotos: 24 };
    if (u.includes('ce_evento_publico')) return J(ev);
    if (u.includes('/rest/v1/ce_eventos')) return J([ev]);
    if (u.includes('/rest/v1/ce_items') || u.includes('ce_items_de')) return J((b.p_desde || +(/offset=(\d+)/.exec(u) || [0, 0])[1]) ? [] : muro);
    if (u.includes('ce_mi_rollo')) { x.tokens.add(b.p_token); if (o.entrar && ++x.entradas <= 2) return J({ code: 'PT429', message: 'Se están abriendo muchas cámaras juntas, probá de nuevo en un minuto' }, 429);
      return J({ token: b.p_token, nombre: b.p_nombre, disparos: 0, cupo: 24, camara: true, cerrado: false, revelado: !o.entrar, revela_en: null }); }
    if (u.includes('ce_album_de')) return J({ revelado: true, mias: [], todas: todas.slice(0, 400), total_fotos: N, total_invitados: 90 });
    if (u.includes('ce_album_mas')) return o.vieja ? J({ code: 'PGRST202', message: 'Could not find the function' }, 404) : J(todas.slice(b.p_desde, b.p_desde + b.p_cuanto));
    if (u.includes('ce_album_pagina')) return J(todas.slice(0, 220).slice(b.p_desde, b.p_desde + b.p_cuanto));
    if (u.includes('ce_camara_stats')) return J({ invitados: 90, fotos: 220, revelado: true });
    if (u.includes('ce_quien_soy')) return J({ llego_la_clave: true, es_maestra: false });
    if (u.includes('/object/sign/') && q.method() === 'POST') { if (x.cortar) return r.abort('failed').catch(() => {}); x.firmas.push(b.paths.length); return J(b.paths.map((p) => ({ path: p, signedURL: '/object/sign/ce-rollos/' + p + '?t=1' }))); }
    if (u.includes('/object/')) return r.fulfill({ status: 200, contentType: u.includes('.webm') ? 'audio/webm' : 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: JPG }).catch(() => {});
    return J({ code: 'PGRST202' }, 404);
  });
  return x;
}
const rutas = (p) => p.evaluate(() => [...document.querySelectorAll('#grillaTodas figure')].map((f) => f.dataset.ruta));
async function bajar(p, hasta, ms = 45000) { const t = Date.now(); let n = 0; while (Date.now() - t < ms) { await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); n = await p.locator('#grillaTodas figure').count(); if (n >= hasta) break; await p.waitForTimeout(80); } return n; }
async function partes(p, sel, tope) {
  await p.evaluate((t) => { try { TOPE_ZIP = t; } catch (e) {} window.TOPE_ZIP = t; }, tope); const nombres = []; let n = 0, sueltos = [];
  for (; n < 12; n++) { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click(sel)]); sueltos.push(d.suggestedFilename());
    const z = await JSZip.loadAsync(fs.readFileSync(await d.path())); nombres.push(...Object.keys(z.files).filter((k) => !z.files[k].dir)); await p.waitForFunction((s) => !document.querySelector(s).disabled, sel);
    if (!/parte/i.test(await p.innerText(sel))) { n++; break; } }
  return { n, nombres, sueltos };
}
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), errs = [];
  const abrir = async (o, ruta, guion) => { const c = await br.newContext({ viewport: { width: 390, height: 700 }, permissions: ['camera'], acceptDownloads: true }); const x = await red(c, o); if (guion) await c.addInitScript(guion, COD);
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto(BASE + ruta); return { p, x }; };
  const inv = (c) => { localStorage.setItem('ce:revelado:' + c, '1'); localStorage.setItem('ce:rollo:' + c, JSON.stringify({ token: 'tok-invitado-1', nombre: 'Ana' })); };
  const org = (c) => localStorage.setItem('ce:claves', JSON.stringify({ [c]: 'ABC234' }));
  await Promise.all([
    (async () => { const { p, x } = await abrir({ entrar: 1 }, '/rollo.html?e=' + COD); await p.fill('#nombreG', 'Ana'); await p.click('#entrar');
      const ok = await p.waitForSelector('#disparo', { timeout: 40000 }).then(() => 1, () => 0); af(ok, 'con "muchas cámaras juntas" espera y entra solo'); af(x.tokens.size === 1, 'y no abre dos cámaras', x.tokens.size); })(),
    (async () => { const { p, x } = await abrir({}, '/rollo.html?e=' + COD, inv); await p.click('[data-t="todas"]'); await p.waitForSelector('#grillaTodas figure'); await p.waitForTimeout(400);
      af(x.firmas.reduce((a, b) => a + b, 0) <= 300, 'al abrir firma solo lo que se ve', x.firmas.join('+'));
      await bajar(p, 200); x.cortar = true; await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); const b = p.locator('#grillaTodas .mas-fotos button');
      let dijo = 0; for (let k = 0; k < 60 && !dijo; k++) { await p.waitForTimeout(500); dijo = await b.count(); if (!dijo) await p.evaluate(() => { scrollTo(0, 0); scrollTo(0, document.body.scrollHeight); }); }      // la tanda que ya venía puede llegar antes del corte
      af(dijo, 'si se corta en el medio, lo dice'); x.cortar = false; await b.click();
      const n = await bajar(p, N), r = await rutas(p); af(n === N && new Set(r).size === N, `bajando se llega a las ${N}`, `${n}, distintas ${new Set(r).size}`); af(r.join() === todas.map((f) => f.ruta).join(), 'en orden y sin saltear');
      await p.locator('#grillaTodas figure').last().click(); af((await p.innerText('#pieF')).includes(`${N} / ${N}`), 'el visor sabe cuál es la última', await p.innerText('#pieF')); })(),
    (async () => { const { p } = await abrir({ vieja: 1 }, '/rollo.html?e=' + COD, inv); await p.click('[data-t="todas"]'); await p.waitForSelector('#grillaTodas figure'); const n = await bajar(p, 400); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(900); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(500);
      af(n === 400 && /400 últimas/.test(await p.innerText('#grillaTodas .mas-fotos')), 'con la base sin la función nueva muestra 400 y lo dice', n + ' ' + await p.innerText('#grillaTodas .mas-fotos')); })(),
    (async () => { const { p } = await abrir({}, '/rollo.html#ev/' + COD, org); await p.waitForSelector('#bajarTodas'); const r = await partes(p, '#bajarTodas', JPG.length * 90);
      af(r.n >= 3 && r.nombres.length === 220 && new Set(r.nombres).size === 220, 'el rollo baja en partes y están las 220', `${r.n} partes, ${r.nombres.length} fotos`); af(/parte 1/.test(r.sueltos[0]), 'cada archivo dice qué parte es', r.sueltos[0]); })(),
    (async () => { const { p } = await abrir({ muro: 1 }, '/muro.html#album/' + COD + '/guardar', org); await p.waitForSelector('#dl'); const r = await partes(p, '#dl', JPG.length * 20);
      af(r.n >= 2 && new Set(r.nombres).size === 40, 'el muro también, y no falta nada', `${r.n} partes, ${r.nombres.length}`); af(r.nombres.filter((x) => /saludos de voz/.test(x)).length === 6, 'con los saludos de voz'); })(),
  ]);
  af(!errs.length, 'sin errores de JavaScript', errs[0]);
  await br.close(); console.log(fallas ? `\n${fallas} FALLAS` : '\n✓ Sin fallas'); process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('SE CORTÓ: ' + e.message); process.exit(1); });
