/* Saca las pantallas REALES de la muestra de Captain (#/muestra) para el
   video de venta (escena-captain.js). Sin base de datos: la muestra anda sola.
       BASE=http://127.0.0.1:8099 node video/capturar-captain.js */
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8099';
const OUT = path.join(__dirname, 'img-captain'); fs.mkdirSync(OUT, { recursive: true });
const RESP = ['Las tres, en ese orden', 'Los auriculares', 'Las dos últimas', '😂', 'Sorpresa hasta el final'];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const foto = n => p.screenshot({ path: `${OUT}/${n}.png` });
  const cerrarNivel = async () => { for (let i = 0; i < 6; i++) { await p.waitForTimeout(300); const v = p.getByRole('button', { name: /^(¡Vamos!|¡Genial!)$/ }); if (!(await v.isVisible())) return; await v.click(); await p.waitForTimeout(500); } };
  const abrir = async t => { await cerrarNivel(); await p.getByRole('button', { name: 'Misiones', exact: true }).click(); await p.waitForTimeout(400); await p.getByRole('button', { name: new RegExp(t) }).first().click(); await p.waitForTimeout(500); };
  const seguir = async () => { await p.getByRole('dialog').getByRole('button', { name: /^(Seguir|Cerrar)$/ }).last().click(); await p.waitForTimeout(900); await cerrarNivel(); };
  await p.goto(BASE + '/captain/#/muestra');
  await p.getByRole('button', { name: 'Descubrir mi misión' }).waitFor();
  await p.waitForTimeout(1800); await foto('01-sobre');
  await p.getByRole('button', { name: 'Descubrir mi misión' }).click();
  await p.getByRole('button', { name: 'Acepto la misión' }).waitFor({ timeout: 8000 }); await p.waitForTimeout(1800); await foto('02-bienvenida');
  await p.getByRole('button', { name: 'Acepto la misión' }).click();
  await p.getByPlaceholder('Ej: Martín').fill('Caro'); await p.getByPlaceholder('Ej: Los Invencibles').fill('Las Reinas del Vals');
  await p.getByRole('button', { name: 'Siguiente' }).click(); await p.getByRole('button', { name: 'diamond' }).click(); await p.getByRole('button', { name: '#ec4899' }).click();
  await foto('03-equipo'); await p.getByRole('button', { name: 'Siguiente' }).click();
  await p.getByPlaceholder(/nadie nos frena/).fill('¡Mesa 7, la que más baila!');
  await p.getByRole('button', { name: '¡Entrar a la misión!' }).click();
  await p.getByText('Próximos desafíos').waitFor({ timeout: 8000 }); await p.waitForTimeout(1500); await foto('04-tablero');
  await abrir('Trivia'); await p.getByRole('button', { name: '¡Empezar la trivia!' }).click();
  for (let i = 0; i < 5; i++) {
    await p.getByText(`Pregunta ${i + 1} de 5`).waitFor();
    if (i === 1) await foto('05-trivia');
    await p.getByRole('button', { name: new RegExp(RESP[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click();
    if (i === 1) { await p.waitForTimeout(300); await foto('06-trivia-acierto'); }
  }
  await p.getByText('+250').first().waitFor({ timeout: 8000 }); await p.waitForTimeout(800); await foto('07-trivia-puntos'); await seguir();
  await abrir('ruleta');
  await p.getByRole('button', { name: 'Girar la ruleta' }).click(); await p.waitForTimeout(1500); await foto('08-ruleta-gira');
  await p.getByRole('button', { name: '¡Lo cumplimos!' }).waitFor({ timeout: 8000 }); await p.waitForTimeout(500); await foto('09-ruleta-reto');
  await p.getByRole('button', { name: '¡Lo cumplimos!' }).click(); await p.getByText('¡Enviada!').waitFor(); await seguir();
  await abrir('Memotest'); await p.waitForTimeout(500); await foto('10-memotest');
  await p.keyboard.press('Escape'); await p.getByRole('dialog').getByRole('button', { name: /Cerrar/ }).last().click().catch(()=>{}); await p.waitForTimeout(600); await cerrarNivel();
  await abrir('palabra secreta'); await p.locator('input.input').fill('VALS'); await p.getByRole('button', { name: 'Probar' }).click();
  await p.getByText('+100').first().waitFor(); await p.waitForTimeout(500); await foto('11-palabra'); await seguir();
  await abrir('Un deseo'); await p.locator('textarea').fill('Lola, que esta noche sea la primera de muchas. ¡Te queremos!');
  await p.getByRole('button', { name: 'Enviar' }).click(); await p.getByText('+80').first().waitFor(); await seguir();
  await cerrarNivel();
  await p.getByRole('button', { name: 'Inicio', exact: true }).click(); await p.waitForTimeout(800);
  const cofre = p.getByRole('button', { name: /Cofre sorpresa/ }).first();
  if (await cofre.isVisible()) { await foto('12-cofre-tarjeta'); await cofre.click(); await p.waitForTimeout(700); for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Abrir el cofre' }).click(); await p.waitForTimeout(500); } await p.getByText('puntos extra').waitFor({ timeout: 8000 }); await p.waitForTimeout(700); await foto('13-cofre-premio'); await p.getByRole('button', { name: '¡A seguir sumando!' }).click(); await p.waitForTimeout(1500); await cerrarNivel(); }
  await p.getByRole('button', { name: 'Ranking', exact: true }).click(); await p.waitForTimeout(1500); await foto('14-ranking');
  await p.getByRole('button', { name: 'Inicio', exact: true }).click(); await p.waitForTimeout(1500); await foto('15-inicio');
  await b.close(); console.log('listo', fs.readdirSync(OUT).join(' '));
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
