/* ═══════════════════════════════════════════════════════════════
   EL LISTADO: cómo lee el cliente quiénes confirmaron

   Es la única pantalla del producto que usa quien contrató, y la usa
   una vez: la semana antes de la fiesta, para armar las mesas. Si
   dice un número equivocado no hay forma de notarlo —la planilla
   está en Google y nadie la va a ir a contar a mano—, así que
   encarga comida para la gente que diga esto.

   Lo que se mide acá es justamente eso: que los tres números y la
   tabla salgan de lo que manda la PLANILLA y no de una columna
   adivinada por la página. Contados de los dos lados, el día que la
   columna se llame distinto la pantalla dice "0 confirmaron" con la
   planilla llena y no hay ningún error a la vista.

   El Apps Script no se toca desde acá: se lo reemplaza interceptando
   el pedido, igual que `puertas.js` hace con el HTML. La lógica de
   adentro del Apps Script la mide `pruebas/rsvp.js`, sin navegador.
   ═══════════════════════════════════════════════════════════════ */
const { chromium } = require('playwright');
const BASE = 'http://127.0.0.1:8099';
/* Dos plantillas: el listado de siempre y el PANEL DE LA FIESTA
   (02/12/2026, familias y mesas). Las mismas pruebas corren contra las
   dos (`node pruebas/panel.js` es esto con la segunda), y las del panel
   solo contra el panel. */
const ES_PANEL = process.argv[2] === 'panel';
const PLANTILLA = BASE + '/invitaciones/' + (ES_PANEL ? 'plantilla-panel' : 'plantilla-listado') + '/index.html';

const fallas = [];
const mal = (m) => { fallas.push(m); console.log('  ✗ ' + m); };
const bien = (m) => console.log('  ✓ ' + m);
const es = (c, m) => c ? bien(m) : mal(m);
const titulo = (t) => console.log('\n─── ' + t + ' ───');

const URL_FALSA = 'https://script.google.com/macros/s/AKfyFALSA123/exec';

/* La planilla de mentira: seis invitados y el resumen que mandaría el
   Apps Script de verdad, con una columna que NO se llama como la de
   Pía, que es lo que la página no puede dar por sentado. */
const RESPUESTA = {
  invitados: [
    { 'Cuándo': '2027-02-01 21:10', Nombre: 'Sofía Pérez',  Confirma: 'Sí',     'Menú': 'Vegetariano' },
    { 'Cuándo': '2027-02-01 21:12', Nombre: 'Bruno Díaz',   Confirma: 'No',     'Menú': '' },
    { 'Cuándo': '2027-02-01 21:20', Nombre: 'Caro Gómez',   Confirma: 'Sí',     'Menú': 'Sin TACC' },
    { 'Cuándo': '2027-02-02 10:02', Nombre: 'Diego Ruiz',   Confirma: 'no voy', 'Menú': '' },
    { 'Cuándo': '2027-02-02 10:40', Nombre: 'Elena Soto',   Confirma: 'Sí',     'Menú': '' },
    { 'Cuándo': '2027-02-02 11:15', Nombre: 'Fede Álvarez', Confirma: 'Sí',     'Menú': '' }
  ],
  resumen: { total: 6, confirmados: 4, no: 2 },
  columnas: { nombre: 'Nombre', confirma: 'Confirma' }
};

/* Abre la plantilla con su CONFIG rellenada —como quedaría copiada a
   <evento>/listado/— y con el Apps Script reemplazado. */
async function abrir(ctx, { responde = RESPUESTA, config = true, evento = '' } = {}) {
  const pag = await ctx.newPage();
  const errores = [];
  pag.on('pageerror', e => errores.push(String(e)));
  if (config) {
    await pag.route(PLANTILLA, async ruta => {
      const r = await ruta.fetch();
      let html = await r.text();
      html = html.replace('nombreEvento: ""', 'nombreEvento: "Casamiento de prueba"')
                 .replace('appsScriptUrl: ""', `appsScriptUrl: "${URL_FALSA}"`);
      /* Con la planilla central la fiesta es una PESTAÑA, y la pantalla
         tiene que decir cuál: sin esto, CONFIG.evento queda vacío y la
         comprobación mediría una pantalla que no existe. */
      if (evento) html = html.replace('evento: ""', `evento: "${evento}"`);
      await ruta.fulfill({ response: r, body: html });
    });
  }
  await pag.route('https://script.google.com/**', ruta =>
    ruta.fulfill({ status: 200, contentType: 'application/json',
                   body: JSON.stringify(typeof responde === 'function' ? responde(ruta.request().url()) : responde) }));
  await pag.goto(PLANTILLA, { waitUntil: 'domcontentloaded' });
  return { pag, errores };
}

const txt = async (pag, sel) => (await pag.locator(sel).first().innerText()).trim();

(async () => {
  const navegador = await chromium.launch();
  /* Un contexto por bloque: el localStorage de uno le saltea el portón
     al siguiente y la comprobación de la puerta pasaría sin medirla.
     El bloque de la clave guardada pide los suyos aparte. */
  const nuevoCtx = () => navegador.newContext({ acceptDownloads: true });
  let ctx = await nuevoCtx();

  titulo('la puerta: sin la clave no se ve nada');
  {
    const { pag, errores } = await abrir(ctx);
    const cuerpo = (await pag.locator('body').innerText()).toLowerCase();
    es(cuerpo.includes('clave'), 'pide la clave al entrar');
    es(!cuerpo.includes('sofía'), 'y no hay ni un nombre en la pantalla');
    es(await pag.locator('#tabla-wrap').isHidden(), 'la tabla está escondida');

    /* La clave la comprueba el Apps Script, no la página: acá se
       simula que contesta que no. */
    await pag.route('https://script.google.com/**', r =>
      r.fulfill({ status: 200, contentType: 'application/json',
                  body: JSON.stringify({ error: 'clave', mensaje: 'Clave incorrecta.' }) }));
    await pag.fill('#clave-input', 'la-que-no-es');
    await pag.keyboard.press('Enter');
    await pag.waitForTimeout(400);
    es((await pag.locator('body').innerText()).toLowerCase().includes('no'),
       'con una clave que no es, lo dice');
    es(await pag.locator('#tabla-wrap').isHidden(), 'y la tabla sigue escondida');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('con la clave: los tres números salen de la planilla');
  {
    const { pag, errores } = await abrir(ctx);
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });

    es(await txt(pag, '#stat-total') === '6', 'en total: 6');
    es(await txt(pag, '#stat-confirmados') === '4', 'confirmados: 4');
    es(await txt(pag, '#stat-no') === '2', 'no asisten: 2');

    const filas = await pag.locator('#tabla-body tr').count();
    es(filas === 6, 'la tabla trae las seis filas');
    const cuerpo = await pag.locator('#tabla-body').innerText();
    es(cuerpo.includes('Sofía Pérez') && cuerpo.includes('Fede Álvarez'),
       'con los nombres, el primero y el último');
    es(cuerpo.includes('Vegetariano') && cuerpo.includes('Sin TACC'),
       'y las columnas que la invitación agregó sola');

    /* El verde y el rojo salen de la MISMA cuenta que los números. */
    es(await pag.locator('#tabla-body .confirma-si').count() === 4,
       'cuatro filas marcadas como que van');
    const noVa = await pag.locator('#tabla-body .confirma-no').allInnerTexts();
    es(noVa.some(t => t.includes('no voy')),
       '"no voy" queda marcado como que NO va');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('la clave se escribe una vez por evento');
  {
    const { pag } = await abrir(ctx);
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    await pag.close();

    const { pag: p2 } = await abrir(ctx);
    await p2.waitForSelector('#tabla-wrap:visible', { timeout: 5000 }).catch(() => {});
    es(await p2.locator('#tabla-wrap').isVisible(), 'al volver entra solo');
    const guardadas = await p2.evaluate(() =>
      Object.keys(localStorage).filter(k => k.startsWith('ce:listado')));
    es(guardadas.length === 1 && guardadas[0] !== 'ce:listado:clave',
       `la guarda con una llave propia de ese evento (${guardadas[0]})`);
    await p2.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('un Apps Script a medio armar se distingue de una clave mala');
  {
    const { pag } = await abrir(ctx, {
      responde: { error: 'sin_clave_configurada',
                  mensaje: 'Falta correr la función preparar() una vez.' } });
    await pag.fill('#clave-input', 'lo-que-sea');
    await pag.keyboard.press('Enter');
    await pag.waitForTimeout(400);
    const t = (await pag.locator('body').innerText()).toLowerCase();
    es(t.includes('apps script') || t.includes('planilla'),
       'dice que falta terminar de armarlo, no "esa clave no es"');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('la planilla vacía no parece rota');
  {
    const { pag, errores } = await abrir(ctx, {
      responde: { invitados: [], resumen: { total: 0, confirmados: 0, no: 0 } } });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForTimeout(500);
    const t = (await pag.locator('body').innerText()).toLowerCase();
    es(t.includes('todav') || t.includes('ningun') || t.includes('nadie') || t.includes('vac'),
       'dice que todavía no confirmó nadie');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('contra una planilla con el Apps Script VIEJO');
  {
    /* Hasta que no se pegue el doGet nuevo, la planilla de Pía
       contesta así: sin resumen, sin decir con qué columnas trabajó,
       y con los títulos de SU formulario. La pantalla tiene que
       servir igual — si no, el día que se migre se rompe el listado
       de una clienta que hoy anda. */
    const { pag, errores } = await abrir(ctx, { responde: { invitados: [
      { 'Fecha y hora de la confirmación': '2026-11-01 20:00',
        'Persona 1 - Nombre': 'Sofía', '¿Confirma?': 'Confirmo asistencia',
        'Canción pedida': 'Cualquiera' },
      { 'Fecha y hora de la confirmación': '2026-11-01 20:30',
        'Persona 1 - Nombre': 'Bruno', '¿Confirma?': 'No voy a poder',
        'Canción pedida': '', 'Persona 4 - Nombre': '' }
    ] } });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    es(await txt(pag, '#stat-total') === '2', 'cuenta los dos');
    es(await txt(pag, '#stat-confirmados') === '1', 'y uno solo confirmado');
    es(await pag.locator('#tabla-body .confirma-si').count() === 1,
       'encuentra sola la columna "¿Confirma?" y pinta el verde');
    /* Y no la de al lado: "Fecha y hora de la confirmaCIÓN" contiene
       la palabra, y buscándola por "contiene" el listado pintaba el
       sí/no contra el reloj. */
    es(await pag.evaluate(() => COL_CONFIRMA) === '¿Confirma?',
       'y no se queda con la del reloj, que dice "confirmación"');
    es(await pag.evaluate(() => COL_NOMBRE) === 'Persona 1 - Nombre',
       'y encuentra la del nombre aunque se llame "Persona 1 - Nombre"');
    es((await pag.locator('#tabla-body').innerText()).includes('Sofía'),
       'y dibuja las columnas de ESE formulario');
    /* Un formulario que admite cinco acompañantes trae veinte columnas
       que nadie llenó. Con todas puestas la tabla no se lee. */
    /* En minúsculas: la cabecera va en mayúsculas por CSS e innerText
       devuelve el texto YA transformado. Es la regla de siempre. */
    const cab = (await pag.locator('#tabla-head').innerText()).toLowerCase();
    es(!cab.includes('persona 4'), 'y deja apagada la columna que no contestó nadie');
    es(cab.includes('canción pedida'), 'pero muestra la que contestó alguien');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('el Excel, que es para lo que de verdad entra');
  {
    const { pag } = await abrir(ctx);
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    const bajada = pag.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await pag.click('#btn-excel');
    const d = await bajada;
    es(!!d, 'el botón baja un archivo');
    if (d) es(/\.xlsx$/.test(d.suggestedFilename()),
              `y es un Excel (${d.suggestedFilename()})`);
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('la plantilla sin llenar avisa, no se queda muda');
  {
    const { pag } = await abrir(ctx, { config: false });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForTimeout(400);
    const t = (await pag.locator('body').innerText()).toLowerCase();
    es(t.includes('config') || t.includes('falta'),
       'con CONFIG vacío dice qué falta');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('el listado de verdad que ya está publicado');
  {
    /* La plantilla puede estar perfecta y la copia publicada no abrir:
       las librerías van por camino relativo (../../lib/) y desde otra
       profundidad eso es un 404 sin error a la vista. */
    const pag = await ctx.newPage();
    const errores = []; pag.on('pageerror', e => errores.push(String(e)));
    await pag.route('https://script.google.com/**', r =>
      r.fulfill({ status: 200, contentType: 'application/json',
                  body: JSON.stringify(RESPUESTA) }));
    await pag.goto(BASE + '/pia/listado/', { waitUntil: 'domcontentloaded' });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    es(await txt(pag, '#stat-confirmados') === '4', 'abre y cuenta');
    es(await pag.evaluate(() => typeof XLSX !== 'undefined'),
       'y la librería del Excel le llega por su camino relativo');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  /* ══════════ el número grande son PERSONAS ══════════
     Lo reportó el dueño con la planilla en la mano: «confirmaron dos
     personas pero en la cuenta figura como 1». El tablero contaba
     RESPUESTAS, y una respuesta que dice "Cuántos: 4" es una familia
     de cuatro. Contada como una, el cliente encarga comida para menos
     gente de la que va a ir, y eso se descubre la noche de la fiesta.

     Se mide con las dos mitades: que el número de arriba sume la
     gente, y que el de las respuestas siga siendo el de las
     respuestas — si se arregla uno y se rompe el otro, el cliente
     deja de saber cuántas familias le contestaron. */
  {
    const titulo2 = (t) => console.log('\n─── ' + t + ' ───');
    /* La clave se guarda en el aparato, así que a la segunda pantalla
       ya entra sola y el campo ni se dibuja: pedírselo la cuelga
       esperando un campo que no existe. */
    const entrar = async (pg) => {
      if (await pg.locator('#clave-input').isVisible().catch(() => false)){
        await pg.fill('#clave-input', 'la-clave');
        await pg.keyboard.press('Enter');
      }
      await pg.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    };
    titulo2('cuánta gente viene, no cuántas respuestas');
    const conCuantos = { invitados: [
      { 'Cuándo': '2028-01-02 13:00', Nombre: 'Jere Arone', Confirma: 'Sí', 'Cuántos': '2' },
      { 'Cuándo': '2028-01-02 13:02', Nombre: 'Aquiles',    Confirma: 'Sí', 'Cuántos': '4' },
      { 'Cuándo': '2028-01-02 13:05', Nombre: 'Carla',      Confirma: 'No', 'Cuántos': '' }
    ], columnas: { nombre: 'Nombre', confirma: 'Confirma' } };

    /* Sin resumen: lo cuenta la pantalla con las filas que ya tiene.
       Es el caso de HOY, con el Apps Script que ya está publicado y
       sin volver a pegar nada. */
    const { pag, errores } = await abrir(ctx, { responde: conCuantos });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    es(await txt(pag, '#stat-confirmados') === '6',
       `vienen 6 personas (2 + 4), no 2 respuestas (dio ${await txt(pag, '#stat-confirmados')})`);
    es(await txt(pag, '#stat-total') === '3', 'y siguen siendo 3 respuestas');
    es(await txt(pag, '#stat-no') === '1', 'y una que no viene');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();

    /* Y con el resumen de la planilla, que es quien tiene los títulos
       de verdad: gana el suyo. */
    const { pag: pag2 } = await abrir(ctx, { responde: Object.assign({}, conCuantos, {
      resumen: { total: 3, confirmados: 2, no: 1, personas: 6 } }) });
    await entrar(pag2);
    es(await txt(pag2, '#stat-confirmados') === '6', 'y con el resumen de la planilla, lo mismo');
    await pag2.close();

    /* Un "no" con un número escrito antes de cambiar la respuesta no
       puede sumar gente que no va. */
    const { pag: pag3 } = await abrir(ctx, { responde: { invitados: [
      { 'Cuándo': '2028-01-02 13:00', Nombre: 'Carla', Confirma: 'No', 'Cuántos': '4' }
    ], columnas: { nombre: 'Nombre', confirma: 'Confirma' } } });
    await entrar(pag3);
    es(await txt(pag3, '#stat-confirmados') === '0',
       'y el que dijo que no, no suma su número');
    await pag3.close();
  }

  /* ══════════ una fila por PERSONA ══════════
     Pedido del dueño con la planilla en la mano: «que cada una sea una
     fila diferente, así no es tan difícil contabilizar quién respondió
     y es más fácil para imprimir la lista». Una respuesta que dice
     "somos 3" llegaba como UNA fila con los otros dos metidos en
     columnas de al costado, así que para saber quién va a la fiesta
     había que leer a lo ancho.

     Se mide por las dos mitades: que haya una fila por persona CON SU
     comida, y que los números de arriba sigan separando gente de
     respuestas. */
  {
    const titulo3 = (t) => console.log('\n─── ' + t + ' ───');
    titulo3('una fila por persona');
    const grupo = { invitados: [
      { 'Cuándo': '2028-01-02 13:00', Nombre: 'Cris', Confirma: 'Sí', 'Cuántos': '3',
        Mensaje: 'Que la pases hermoso', Comida: 'Diabético',
        'Invitado 2': 'Nicki', 'Comida 2': 'Vegetariano',
        'Invitado 3': '', 'Comida 3': 'Ninguno' },
      { 'Cuándo': '2028-01-02 13:10', Nombre: 'Carla', Confirma: 'No', 'Cuántos': '',
        Mensaje: '', Comida: '', 'Invitado 2': '', 'Comida 2': '',
        'Invitado 3': '', 'Comida 3': '' }
    ], columnas: { nombre: 'Nombre', confirma: 'Confirma' } };

    const entrar2 = async (pg) => {
      if (await pg.locator('#clave-input').isVisible().catch(() => false)){
        await pg.fill('#clave-input', 'la-clave');
        await pg.keyboard.press('Enter');
      }
      await pg.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    };

    const { pag, errores } = await abrir(ctx, { responde: grupo });
    await entrar2(pag);

    const filas = await pag.evaluate(() => [...document.querySelectorAll('#tabla-body tr')]
      .map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent)));
    es(filas.length === 4, filas.length === 4
      ? 'dos respuestas (3 personas + 1) dan 4 filas'
      : `dos respuestas dan ${filas.length} filas y tendrían que dar 4`);

    const cols = await pag.evaluate(() => [...document.querySelectorAll('#tabla-head th')]
      .map(t => t.textContent));
    /* Las columnas de al costado desaparecen: ahora cada acompañante
       tiene SU fila, así que "Invitado 2" repetido a lo ancho es
       exactamente lo que se vino a sacar. */
    const alCostado = cols.filter(c => /\s\d+$/.test(c));
    es(alCostado.length === 0, alCostado.length === 0
      ? 'y ya no hay columnas "Invitado 2 / Comida 2" a lo ancho'
      : `quedaron columnas al costado: ${alCostado.join(', ')}`);

    const texto = filas.map(f => f.join(' ')).join(' | ');
    es(/Cris/.test(texto) && /Nicki/.test(texto),
       'cada acompañante aparece con su nombre en su propia fila');

    /* Y con SU comida: si la de uno se copia a los demás, el salón
       recibe tres platos iguales. */
    const iCom = cols.indexOf('Comida');
    const comidas = iCom >= 0 ? filas.slice(0, 3).map(f => f[iCom]) : [];
    es(comidas.join(',') === 'Diabético,Vegetariano,Ninguno',
       iCom < 0 ? 'no hay columna de comida' : `cada fila lleva su comida: ${comidas.join(' · ')}`);

    /* Y NINGUNA columna que repita con quién vino cada uno. Hubo una
       —"Grupo", después "Mesa sugerida"— y el dueño la sacó: «va a ser
       mucho relleno». Esto es una lista para imprimir, y un renglón
       repetido en cada fila es una columna más que no se lee. Las
       personas de una misma respuesta salen una debajo de la otra, así
       que el grupo se ve por el orden. */
    const relleno = cols.filter(c => /grupo|mesa|vino con/i.test(c));
    es(relleno.length === 0, relleno.length === 0
      ? 'y no se agrega ninguna columna de relleno'
      : `volvió una columna de relleno: ${relleno.join(', ')}`);

    /* Y tampoco "Cuántos": con una fila por persona ese número ya está
       contado —son las filas— y repetido en cada renglón es una
       columna más que no se lee. */
    const cuantos = cols.filter(c => /cu[aá]nt/i.test(c));
    es(cuantos.length === 0, cuantos.length === 0
      ? 'y "Cuántos" tampoco, que ya lo dicen las filas'
      : `volvió la columna "${cuantos[0]}", que repite en cada fila el número del grupo`);
    es(filas[0][0] === 'Cris' && filas[1][0] === 'Nicki',
       'y los del mismo grupo salen uno debajo del otro');

    /* Lo que contestó la respuesta —el tema, el mensaje— va SOLO en la
       fila del que contestó. Repetido en las de sus acompañantes son
       tres párrafos iguales uno abajo del otro, que es el relleno que
       el dueño sacó. El sí/no es la excepción: vienen o no vienen
       todos, así que ése sí va en cada fila. */
    const iMsj = cols.indexOf('Mensaje'), iConf = cols.indexOf('Confirma');
    es(iMsj >= 0 && filas[0][iMsj] !== '' && filas[1][iMsj] === '' && filas[2][iMsj] === '',
       iMsj < 0 ? 'el mensaje no llega al tablero'
                : 'el mensaje aparece una vez, en la fila del que contestó');
    es(filas.slice(0, 3).every(f => f[iConf] === 'Sí'),
       'y el sí/no sigue en cada fila, porque vienen o no vienen todos');

    es(await txt(pag, '#stat-confirmados') === '3', 'arriba siguen siendo 3 los que vienen');
    es(await txt(pag, '#stat-total') === '2', 'y 2 las respuestas');
    es(await txt(pag, '#stat-no') === '1', 'y 1 la que no viene');
    es(errores.length === 0, 'sin errores de JavaScript');

    /* Lo que se baja a Excel tiene que ser lo mismo que está en
       pantalla: es de donde el cliente imprime, y recibir otra lista es
       peor que no tenerla. Se mide INTERCEPTANDO el archivo, no
       contando otra vez las filas de la tabla — eso daría verde con el
       Excel roto, porque estaría midiendo dos veces lo mismo. */
    const excel = await pag.evaluate(() => new Promise((listo) => {
      const antes = XLSX.writeFile;
      XLSX.writeFile = (wb) => {
        XLSX.writeFile = antes;
        listo(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }));
      };
      document.getElementById('btn-excel').click();
    }));
    es(excel.length === 4, excel.length === 4
      ? 'y el Excel se baja con esas mismas 4 filas'
      : `el Excel se baja con ${excel.length} filas y la pantalla muestra 4`);
    es(excel.some(f => f.Nombre === 'Nicki' && f.Comida === 'Vegetariano'),
       'con el acompañante y su comida adentro del archivo');
    await pag.close();

    /* Una invitación que NO pregunta por acompañantes no se toca: sus
       filas siguen siendo una por respuesta. */
    const { pag: pagS } = await abrir(ctx, { responde: { invitados: [
      { 'Cuándo': '2028-01-02 13:00', Nombre: 'Ana', Confirma: 'Sí' },
      { 'Cuándo': '2028-01-02 13:01', Nombre: 'Beto', Confirma: 'Sí' }
    ], columnas: { nombre: 'Nombre', confirma: 'Confirma' } } });
    await entrar2(pagS);
    const n2 = await pagS.locator('#tabla-body tr').count();
    es(n2 === 2, n2 === 2
      ? 'y una invitación sin acompañantes queda igual que antes'
      : `una invitación sin acompañantes pasó de 2 filas a ${n2}`);
    await pagS.close();
  }

  titulo('con la maestra, el atajo a la planilla');
  {
    /* Pasó de verdad: las confirmaciones estaban guardadas, el listado
       las mostraba, y no se encontraba en qué archivo de Drive — se
       estaba mirando otra pestaña. Con la maestra el Apps Script dice
       dónde está, parado en la pestaña de esa fiesta. */
    ctx = await nuevoCtx();
    const conLink = Object.assign({}, RESPUESTA,
      { planilla: 'https://docs.google.com/spreadsheets/d/XYZ/edit#gid=123' });
    const { pag, errores } = await abrir(ctx, { responde: conLink });
    await pag.fill('#clave-input', 'la-maestra');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    const a = pag.locator('#ir-planilla');
    es(await a.isVisible(), 'aparece el enlace a la planilla');
    es((await a.getAttribute('href')) === conLink.planilla,
       'y lleva a la pestaña de esa fiesta');
    es((await a.getAttribute('rel') || '').includes('noopener'),
       'abre en otra pestaña con rel=noopener');
    const caja = await a.boundingBox();
    es(!!caja && caja.height >= 44, caja
      ? `se puede tocar con el pulgar (${Math.round(caja.height)}px de alto)`
      : 'el enlace no tiene caja');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();

    /* Y DICHO EN PALABRAS, que es lo que vale cuando el Apps Script
       todavía es el de antes y no manda el enlace: en qué pestaña se
       guarda. Buscar la fila en la pestaña equivocada se ve igual que
       una confirmación perdida, y eso ya pasó. */
    const { pag: pagD } = await abrir(ctx, { evento: 'almi15',
      responde: Object.assign({}, RESPUESTA, { claveEvento: 'abc123' }) });
    if (await pagD.locator('#clave-input').isVisible().catch(() => false)) {
      await pagD.fill('#clave-input', 'la-maestra');
      await pagD.keyboard.press('Enter');
    }
    await pagD.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    /* Se pregunta si se VE y después qué dice: el `innerText` de un
       elemento que no se está dibujando devuelve el textContent igual
       —lo dice la especificación— así que leer el texto de un bloque
       escondido da verde con la pantalla muda. Medido: con
       `hidden` puesto a propósito, esta comprobación pasaba. */
    const seVe = await pagD.locator('#donde').isVisible();
    const dicho = (await pagD.locator('#donde').textContent().catch(() => '') || '').toLowerCase();
    es(seVe && dicho.includes('almi15') && dicho.includes('pesta'),
       seVe && dicho ? 'dice en qué pestaña se guarda' : 'NO dice en qué pestaña se guarda');
    await pagD.close();

    /* Al cliente no: el nombre de una pestaña de un archivo que no
       puede abrir es ruido. */
    const { pag: pagE } = await abrir(ctx, { evento: 'almi15' });
    if (await pagE.locator('#clave-input').isVisible().catch(() => false)) {
      await pagE.fill('#clave-input', 'la-del-cliente');
      await pagE.keyboard.press('Enter');
    }
    await pagE.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    es(await pagE.locator('#donde').isHidden(), 'y al cliente no se le dice nada de eso');
    await pagE.close();

    /* Y con la clave del CLIENTE no viene: él no puede abrir la
       planilla, así que un enlace ahí es un enlace muerto. */
    const { pag: pagC } = await abrir(ctx, { responde: RESPUESTA });
    /* La clave quedó guardada del bloque de arriba, así que el portón
       puede no aparecer: se escribe sólo si está. */
    if (await pagC.locator('#clave-input').isVisible().catch(() => false)) {
      await pagC.fill('#clave-input', 'la-del-cliente');
      await pagC.keyboard.press('Enter');
    }
    await pagC.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    es(await pagC.locator('#ir-planilla').isHidden(),
       'sin ese dato, el enlace no se dibuja');
    await pagC.close();
  }

  if (ES_PANEL) {
  /* ══════════ EL PANEL (02/12/2026): familias, mesas y comidas ══════════
     Con una planilla que ya sabe de familias, el panel cruza cada
     respuesta con la familia de su link; con una de antes, no ofrece lo
     que no anda (y todo lo de siempre sigue igual). */
  await ctx.close(); ctx = await nuevoCtx();
  titulo('el panel con familias y mesas');
  {
    const CON_FAMILIAS = {
      invitados: [
        { 'Cuándo': '2026-12-01 20:00', Nombre: 'Ana Benítez', Confirma: 'Sí', 'Cuántos': '2', Comida: 'Ninguno',
          Mensaje: 'Que la pases increíble <b>Pia</b>', Familia: 'a1b2c3', 'Invitado 2': 'Rocío Benítez', 'Comida 2': 'Vegetariano' },
        { 'Cuándo': '2026-12-01 21:00', Nombre: 'Marta Ruiz', Confirma: 'No', 'Cuántos': '', Comida: '', Mensaje: 'No llego, pero te abrazo', Familia: '0a0b0c' },
        { 'Cuándo': '2026-12-02 10:00', Nombre: 'Pedro Suelto', Confirma: 'Sí', 'Cuántos': '1', Comida: 'Celíaco', Familia: '' }
      ],
      resumen: { total: 3, confirmados: 2, no: 1, personas: 3 },
      columnas: { nombre: 'Nombre', confirma: 'Confirma', cuantos: 'Cuántos' },
      familias: [
        { id: 'a1b2c3', nombre: 'Familia Benítez', lugares: 4, tel: '341 555-1234', mesa: 'm1' },
        { id: '0a0b0c', nombre: 'Tía Marta', lugares: 1, tel: '', mesa: '' },
        { id: 'ffeedd', nombre: 'Familia Ortiz', lugares: 3, tel: '', mesa: '' }
      ],
      mesas: [ { id: 'm1', nombre: 'Mesa principal', lugares: 8, principal: true } ],
      version: 2
    };
    const { pag, errores } = await abrir(ctx, { responde: CON_FAMILIAS });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    es(await txt(pag, '#stat-confirmados') === '3', 'arriba, las personas que vienen (3)');
    es(/de 8 invitadas/.test(await txt(pag, '#res-de')), 'de las 8 invitadas (los lugares de las familias)');
    es(/1 familia/.test(await txt(pag, '#proximo-txt')), 'y avisa que una familia todavía no respondió');
    /* El código de la familia no se lee: en la tabla va su nombre. */
    const tabla = await pag.locator('#tabla-body').innerText();
    es(tabla.includes('Familia Benítez') && !tabla.includes('a1b2c3'), 'la tabla muestra la familia por su nombre, no por su código');

    await pag.click('[data-ir="invitados"]');
    const inv = await pag.locator('#inv-cuerpo').innerText();
    const sello = async n => (await pag.locator('.fam', { hasText: n }).locator('.sello').innerText()).toLowerCase();
    es(await sello('Benítez') === 'vienen' && await sello('Tía Marta') === 'no vienen' && await sello('Ortiz') === 'sin responder',
       'cada familia con su sello: vienen, no vienen, sin responder');
    es(inv.includes('Rocío Benítez'), 'con los nombres de los que confirmaron');
    es(inv.toLowerCase().includes('pedro suelto'), 'y aparte, el que respondió con el link general');
    const wa = await pag.locator('.fam', { hasText: 'Benítez' }).locator('a.btn').getAttribute('href');
    es(/^https:\/\/wa\.me\/5493415551234\?text=/.test(wa) && decodeURIComponent(wa).includes('?f=a1b2c3'),
       'su WhatsApp va al teléfono de la familia con SU link (?f=)');
    await pag.click('.filtros button[data-f="pend"]');
    es(await pag.locator('.fam[data-id]').count() === 1, 'el filtro "sin responder" deja solo a la que falta');

    await pag.click('[data-ir="mesas"]');
    const mesas = await pag.locator('#mesas-cuerpo').innerText();
    es(/2 de 8/.test(mesas), 'la mesa cuenta a las personas sentadas (Ana y su acompañante Rocío, 2 de 8)');
    es(/2 de 3/.test(await txt(pag, '#mesas-bajada')), 'de los 3 invitados, dos ya tienen mesa (Pedro no)');

    await pag.click('[data-ir="comidas"]');
    const com = await pag.locator('#comidas-cuerpo').innerText();
    es(com.includes('Vegetariano') && com.includes('Celíaco') && !/Ninguno/.test(com),
       'comidas: solo los que avisaron algo, sin los "Ninguno"');
    es(com.includes('Mesa principal'), 'y con su mesa, para el salón');
    /* MENSAJES: el libro de firmas sale de la columna "Mensaje" de las respuestas. */
    await pag.click('[data-ir="mensajes"]');
    const msj = await pag.locator('#mensajes-cuerpo').innerText();
    es(msj.includes('Que la pases increíble') && msj.includes('No llego, pero te abrazo') && msj.toLowerCase().includes('marta ruiz'),
       'mensajes: aparecen los de todos (también el de quien no puede ir), con su nombre');
    es(await pag.locator('#mensajes-cuerpo .firma b').count() === 2, 'y un mensaje con HTML adentro se muestra como texto, no se ejecuta');
    es(/2 mensajes/.test(await txt(pag, '#msj-bajada')), 'la bajada cuenta los mensajes (2)');
    es(await pag.locator('.navegar [data-ir]').count() === 6 && (await pag.locator('.navegar').getAttribute('class')).includes('apretada'),
       'la barra tiene seis pestañas (sin Música) y se aprieta para que entren');
    /* La ayuda (?): abre, explica las cinco pestañas y se cierra. */
    await pag.click('#ayuda-btn');
    const ay = (await pag.locator('.ayuda').innerText()).toLowerCase();
    es(['resumen', 'invitados', 'mesas', 'comidas', 'mensajes', 'más'].every(x => ay.includes(x)),
       'el botón ? abre la ayuda y explica cada pestaña (incluida Mensajes)');
    await pag.click('.ayuda .cerrar');
    es(await pag.locator('.ayuda').count() === 0, 'y se cierra con "Entendido"');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  /* ══════════ EL MODELO DEL DÍA DE LA FIESTA (04/12/2026) ══════════
     /panelmodelo es la plantilla de verdad con datos inventados: la
     puerta (tildar quién llega, con su mesa), el muro y el rollo. Con la
     plantilla pelada (puerta, muro y rollo apagados) nada de esto se ve. */
  titulo('el día de la fiesta: puerta, muro y rollo');
  {
    /* el modelo es la plantilla: si se separan, el modelo miente */
    {
      const fs = require('fs'), path = require('path');
      const leer = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
      const sinConfig = x => { const i = x.indexOf('const CONFIG = {'), j = x.indexOf('\n};', i) + 3; return x.slice(0, i) + x.slice(j); };
      const sinMentira = x => { const i = x.indexOf('<script>\n/* ══════════ MODELO'); if (i < 0) return x; const j = x.indexOf('</script>\n', i) + 10; return x.slice(0, i) + x.slice(j); };
      es(sinConfig(sinMentira(leer('panelmodelo/index.html'))).split('../lib/').join('../../lib/') === sinConfig(leer('invitaciones/plantilla-panel/index.html')),
         'el modelo es la plantilla del panel (más el servidor de mentira): si cambia la plantilla, hay que rehacerlo');
    }
    const errores = [];
    const pag = await ctx.newPage(); pag.on('pageerror', e => errores.push(e.message));
    await pag.goto(BASE + '/panelmodelo/', { waitUntil: 'networkidle' });
    await pag.waitForSelector('#panel.show', { timeout: 6000 });
    es(await pag.locator('#noche-card').isVisible(), 'el Resumen trae la tarjeta "El día de la fiesta"');
    const hrefs = await pag.locator('#noche-acc a').evaluateAll(l => l.map(a => a.getAttribute('href')));
    es(hrefs.includes('/muro?demo=1') && hrefs.includes('/rollo?demo=1'), 'con los botones al Muro y al Rollo');
    es(await pag.locator('.navegar').evaluate(n => n.classList.contains('deslizable')) && await pag.locator('.navegar [data-ir]').count() === 8,
       'con ocho pestañas la barra se desliza de costado');
    await pag.click('[data-ir="puerta"]');
    es(/3\s*de 11/.test(await txt(pag, '.puerta-n .gran')), 'la puerta cuenta a las personas (3 de 11 ya marcadas)');
    await pag.fill('#puerta-buscar', 'quiroga');
    es(await pag.locator('#puerta-lista .btn-llego').count() === 2 && /Mesa principal/i.test(await txt(pag, '#puerta-lista')),
       'buscar "quiroga" (los que faltan) deja a Agustín y Marcela, con su mesa');
    await pag.click('#puerta-lista li:has-text("Agustín") .btn-llego');
    es(/4\s*de 11/.test(await txt(pag, '.puerta-n .gran')) && /Quedan|Faltan 7/.test(await txt(pag, '.puerta-n')), 'tocar "Llegó" suma uno al instante (4 de 11)');
    await pag.fill('#puerta-buscar', ''); await pag.click('#puerta-filtros [data-v="llegaron"]');
    es(await pag.locator('#puerta-lista .btn-llego.ya').count() === 4 && /\d\d:\d\d/.test(await txt(pag, '#puerta-lista')), 'y aparece entre los que llegaron, con su hora');
    await pag.click('#puerta-lista .btn-llego.ya >> nth=0');
    es(/3\s*de 11/.test(await txt(pag, '.puerta-n .gran')), 'tocarlo de nuevo lo desmarca (por si fue un error)');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('invitados individuales: sentar, quitar, cambiar, agregar y borrar');
  {
    const pedidos = [];
    const RESP = (url) => {
      const u = new URL(url); const a = u.searchParams.get('accion');
      if (a) pedidos.push(Object.fromEntries(u.searchParams));
      if (a === 'sentarPersona' || a === 'borrarPersona') return { ok: true, id: 'pz' + pedidos.length };
      if (a) return { ok: true };
      return { invitados: [
          { 'Cuándo': '2026-12-01 20:00', Nombre: 'Ana Benítez', Confirma: 'Sí', 'Cuántos': '1', Familia: 'a1b2c3' },
          { 'Cuándo': '2026-12-01 21:00', Nombre: 'Marta Ruiz', Confirma: 'No', 'Cuántos': '', Familia: '0a0b0c' },
          { 'Cuándo': '2026-12-02 10:00', Nombre: 'Pedro Suelto', Confirma: 'Sí', 'Cuántos': '1', Familia: '' } ],
        resumen: { total: 3, confirmados: 2, no: 1, personas: 2 },
        columnas: { nombre: 'Nombre', confirma: 'Confirma', cuantos: 'Cuántos' },
        familias: [
          { id: 'a1b2c3', nombre: 'Familia Benítez', lugares: 4, tel: '', mesa: 'm1' },
          { id: '0a0b0c', nombre: 'Tía Marta', lugares: 1, tel: '', mesa: '' }],
        mesas: [{ id: 'm1', nombre: 'Mesa principal', lugares: 8, principal: true }, { id: 'm2', nombre: 'Mesa 2', lugares: 6, principal: false }],
        personas: [],
        version: 2 };
    };
    const { pag, errores } = await abrir(ctx, { responde: RESP });
    pag.on('dialog', d => d.accept());
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    await pag.click('[data-ir="mesas"]');
    const ana = 'a1b2c3|ana benítez', pedro = '|pedro suelto';

    /* 1 · la mesa muestra a las PERSONAS (no a la familia) */
    await pag.click('.mesa-cab[data-id="m1"]');
    es(await pag.locator('.hojaop .fam-x').count() === 1, 'tocar la mesa muestra a cada persona sentada (Ana)');
    es(await pag.locator('.hojaop [data-s]').count() === 1, 'y a los invitados sin mesa para sumar (Pedro; Marta dijo que no)');

    /* 2 · sumar a Pedro: al toque, y la planilla recibe a la persona */
    const antes = pedidos.length;
    await pag.click(`.hojaop [data-s="${pedro}"]`);
    await pag.waitForTimeout(200);
    es(await pag.locator('.mesa-cab[data-id="m1"] .ocupa').innerText().then(t => /2 de 8/.test(t)), 'al sumar a Pedro la mesa pasa a 2 de 8 al instante');
    await pag.waitForTimeout(300);
    es(pedidos.slice(antes).some(q => q.accion === 'sentarPersona' && q.nombre === 'Pedro Suelto' && q.mesa === 'm1'),
       'y lo manda a la planilla como PERSONA (nombre, familia y mesa)');

    /* 3 · quitar a Ana con el botón Quitar */
    await pag.click(`.hojaop [data-q="${ana}"]`);
    await pag.waitForTimeout(300);
    es(pedidos.some(q => q.accion === 'sentarPersona' && q.nombre === 'Ana Benítez' && q.mesa === ''), 'quitar a Ana la deja sin mesa, sola (no se lleva a toda su familia)');
    await pag.click('.hojaop .cerrar-x');

    /* 4 · cambiar de mesa tocando el NOMBRE de la persona */
    await pag.click('[data-ir="mesas"]');
    await pag.click('.segm [data-v="sin"]');
    await pag.click(`.fila-fam[data-k="${ana}"]`);
    await pag.click('.hojaop .opc[data-m="m2"]');
    await pag.waitForTimeout(300);
    es(pedidos.filter(q => q.nombre === 'Ana Benítez').pop().mesa === 'm2', 'tocar el nombre de Ana y elegir la Mesa 2 la pasa, sola');

    /* 5 · agregar un invitado suelto desde la pestaña, y después sentarlo */
    await pag.click('[data-act="invitado"]');
    await pag.fill('.hojaop #inv-nom', 'Lucas Ruiz');
    await pag.click('.hojaop .sumar-form button[type=submit]');
    await pag.waitForTimeout(300);
    es(pedidos.some(q => q.accion === 'sentarPersona' && q.nombre === 'Lucas Ruiz' && q.familia === ''), 'agregar un invitado suelto lo guarda como persona');
    es(await pag.locator('.segm [data-v="sin"]').innerText().then(t => /Sin mesa \(1\)/.test(t)), 'y queda en "Sin mesa" hasta que lo ubiques');

    /* 6 · agregar un invitado desde una mesa: queda sentado ahí */
    await pag.click('[data-act="vista"][data-v="mesas"]');
    await pag.click('.mesa-cab[data-id="m2"]');
    await pag.fill('.hojaop #inv-nom', 'Sofía Gómez');
    await pag.click('.hojaop .sumar-form button[type=submit]');
    await pag.waitForTimeout(300);
    es(pedidos.some(q => q.accion === 'sentarPersona' && q.nombre === 'Sofía Gómez' && q.mesa === 'm2'), 'agregar desde una mesa lo sienta en esa mesa');

    /* 7 · borrar un invitado suelto (solo los agregados a mano se borran) */
    await pag.click('.hojaop .cerrar-x');
    await pag.click('.segm [data-v="sin"]');
    await pag.click('.fila-fam[data-k="|lucas ruiz"]');
    await pag.click('.hojaop [data-x="borrar"]');
    await pag.waitForTimeout(300);
    es(pedidos.some(q => q.accion === 'borrarPersona'), 'se puede borrar a un invitado agregado a mano');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('si la planilla rechaza un cambio, vuelve a como estaba');
  {
    const RESP = (url) => {
      const u = new URL(url); const a = u.searchParams.get('accion');
      if (a === 'sentarPersona') return { ok: false, error: 'ocupado' };
      if (a) return { ok: true };
      return { invitados: [{ 'Cuándo': '2026-12-02 10:00', Nombre: 'Pedro Suelto', Confirma: 'Sí', 'Cuántos': '1', Familia: '' }],
        resumen: { total: 1, confirmados: 1, no: 0, personas: 1 }, columnas: { nombre: 'Nombre', confirma: 'Confirma', cuantos: 'Cuántos' },
        familias: [], mesas: [{ id: 'm1', nombre: 'Mesa principal', lugares: 8, principal: true }], personas: [], version: 2 };
    };
    const { pag, errores } = await abrir(ctx, { responde: RESP });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    await pag.click('[data-ir="mesas"]');
    await pag.click('.segm [data-v="sin"]');
    await pag.click('.fila-fam[data-k="|pedro suelto"]');
    await pag.click('.hojaop .opc[data-m="m1"]');
    await pag.waitForTimeout(800);
    es((await pag.locator('.fila-fam').count()) === 1, 'la planilla dijo que no: Pedro sigue en Sin mesa');
    es((await pag.locator('body').innerText()).toLowerCase().includes('lo dejé como estaba'), 'y avisa que se volvió a como estaba');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('alertas de confirmaciones raras y borrar una respuesta (con la clave)');
  {
    const pedidos = [];
    const RESP = (url) => {
      const u = new URL(url); const a = u.searchParams.get('accion');
      if (a) pedidos.push(Object.fromEntries(u.searchParams));
      if (a === 'borrarRespuesta' && u.searchParams.get('clave') !== 'la-clave') return { error: 'clave' };
      if (a) return { ok: true };
      return { invitados: [
          { 'Cuándo': '2026-12-01 20:00', Nombre: 'Ana Normal', Confirma: 'Sí', 'Cuántos': '3', Revisar: '' },
          { 'Cuándo': '2026-12-01 21:00', Nombre: 'Beto Grande', Confirma: 'Sí', 'Cuántos': '12', Revisar: 'Son 12 lugares: revisar' },
          { 'Cuándo': '2026-12-02 10:00', Nombre: 'Cami Maldad', Confirma: 'Sí', 'Cuántos': '30', Revisar: 'Pidió 100 lugares: se dejaron 30' } ],
        resumen: { total: 3, confirmados: 3, no: 0, personas: 45 }, columnas: { nombre: 'Nombre', confirma: 'Confirma', cuantos: 'Cuántos' },
        familias: [], mesas: [], personas: [], version: 3 };
    };
    const { pag, errores } = await abrir(ctx, { responde: RESP });
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    es(await pag.locator('#alertas:visible .al').count() === 2 && /para revisar \(2\)/i.test(await txt(pag, '#alertas')),
       'el Resumen avisa las 2 confirmaciones para revisar (no la normal)');
    es(/Pidió 100/.test(await txt(pag, '#alertas')), 'y dice por qué');
    await pag.click('#alertas .al:has-text("Beto") [data-a="ok"]');
    await pag.waitForTimeout(200);
    es(pedidos.some(q => q.accion === 'revisada' && q.nombre === 'Beto Grande') && await pag.locator('#alertas .al').count() === 1,
       '"Está bien" la marca como revisada en la planilla y sale del aviso');

    await pag.click('#alertas .al:has-text("Cami") [data-a="del"]');
    es(await pag.locator('.hojaop #cl-otra').count() === 1, 'Borrar NO borra: pide escribir la clave');
    await pag.click('#cl-ok');
    es(/Escribí la clave/.test(await txt(pag, '#cl-err')) && !pedidos.some(q => q.accion === 'borrarRespuesta'), 'sin clave no se manda nada');
    await pag.fill('#cl-otra', 'equivocada'); await pag.click('#cl-ok');
    await pag.waitForTimeout(300);
    es(/no es/.test(await txt(pag, '#cl-err')) && await pag.locator('#alertas:visible .al').count() === 1, 'con una clave equivocada no se borra');
    await pag.fill('#cl-otra', 'la-clave'); await pag.click('#cl-ok');
    await pag.waitForTimeout(400);
    es(pedidos.some(q => q.accion === 'borrarRespuesta' && q.nombre === 'Cami Maldad' && q.clave === 'la-clave'), 'con la clave se manda el borrado de esa persona');
    es(await pag.locator('#alertas:visible').count() === 0 && await pag.locator('.hojaop').count() === 0, 'y desaparece el aviso y se cierra la hoja');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }

  await ctx.close(); ctx = await nuevoCtx();
  titulo('el panel con una planilla de antes (sin familias)');
  {
    const { pag, errores } = await abrir(ctx);
    await pag.fill('#clave-input', 'la-clave');
    await pag.keyboard.press('Enter');
    await pag.waitForSelector('#tabla-wrap:visible', { timeout: 5000 });
    await pag.click('[data-ir="invitados"]');
    es(/se activan/.test(await pag.locator('#inv-cuerpo').innerText()), 'no ofrece cargar familias: avisa que se activa al actualizar');
    es(await pag.locator('#fam-nueva').count() === 0, 'y no hay botón de agregar que no andaría');
    es(errores.length === 0, 'sin errores de JavaScript');
    await pag.close();
  }
  }

  await navegador.close();
  console.log(fallas.length ? `\n${fallas.length} FALLAS` : `\n✓ Sin fallas`);
  process.exit(fallas.length ? 1 : 0);
})();
