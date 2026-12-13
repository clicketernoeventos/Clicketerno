/* Saca cuadros sueltos de la escena para mirarlos: node mirar-captain.js 0.2 4.3 ... */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1080, height: 1920 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + __dirname + '/escena.html'); await p.waitForFunction('window.__listo===true', { timeout: 60000 });
  for (const a of process.argv.slice(2)) { await p.evaluate(t => window.pintar(t), parseFloat(a)); await p.locator('#lienzo').screenshot({ path: process.env.OUT + '/f' + a + '.png' }); }
  if (errs.length) console.log('ERRORES', errs.slice(0, 3)); await b.close();
})();
