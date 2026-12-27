/* Prueba el Apps Script de las confirmaciones SIN Google.
 *
 * Por qué existe: ese código corre en los servidores de Google, no acá,
 * y el que lo estrena es el invitado la noche de la fiesta. Si una
 * columna se crea mal o una confirmación pisa la de otro, no hay
 * ninguna pantalla donde mirarlo: llega un "no anda" por WhatsApp al
 * otro día, con la planilla ya sucia.
 *
 * Así que se le arma una planilla de mentira —con las mismas cinco
 * cosas que usa de SpreadsheetApp— y se lo ataca como lo haría una
 * fiesta: dos invitados a la vez, uno que toca dos veces, uno que
 * cambia de opinión, un campo que no existía, y alguien sin la clave.
 *
 *     node pruebas/rsvp.js
 */
const fs = require('fs'), path = require('path'), vm = require('vm');

const fallas = [];
const mal  = m => { fallas.push(m); console.log('  ✗ ' + m); };
const bien = m => console.log('  ✓ ' + m);
const es = (cond, m) => cond ? bien(m) : mal(m);

/* ── la planilla de mentira ──────────────────────────────────────
   Solo lo que el script usa de verdad. Si algún día usa algo más,
   esto revienta acá y no en la fiesta. */
function hojaFalsa(filas = [], nombre = 'Hoja 1') {
  const d = filas.map(f => f.slice());
  const h = {
    datos: d,
    getName: () => nombre,
    /* El de Google lo tiene y el enlace a la pestaña sale de acá: un
       falso al que le falta un método de los de verdad no mide el
       código, mide al falso. */
    getSheetId: () => 100 + nombre.length,
    getLastRow: () => d.length,
    getLastColumn: () => d.reduce((m, f) => Math.max(m, f.length), 0),
    setFrozenRows: () => h,
    appendRow(f) { d.push(f.slice()); return h; },
    deleteRow(r) { d.splice(r - 1, 1); return h; },
    getDataRange: () => h.getRange(1, 1, Math.max(1, d.length), Math.max(1, h.getLastColumn())),
    getRange(fila, col, nf = 1, nc = 1) {
      const caja = {
        getValues() {
          const sal = [];
          for (let i = 0; i < nf; i++) {
            const f = [];
            for (let j = 0; j < nc; j++) f.push((d[fila - 1 + i] || [])[col - 1 + j] ?? '');
            sal.push(f);
          }
          return sal;
        },
        getDisplayValues: () => caja.getValues().map(f => f.map(v => String(v ?? ''))),
        setValues(v) {
          for (let i = 0; i < v.length; i++) {
            while (d.length < fila + i) d.push([]);
            for (let j = 0; j < v[i].length; j++) d[fila - 1 + i][col - 1 + j] = v[i][j];
          }
          return caja;
        },
        setValue(v) { return caja.setValues([[v]]); },
        setFontWeight: () => caja
      };
      return caja;
    }
  };
  return h;
}

/* ── cargar el .gs.txt con los globales de Apps Script falsos ──── */
function cargar(filas = [], ahora = null) {
  const hoja = hojaFalsa(filas);
  const props = {};
  let uuid = 0;
  const registro = [];
  const caja = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheets: () => [hoja] }) },
    /* El de Google tiene las tres. Con `deleteProperty` sin poner, el
       freno de intentos reventaba acá con "is not a function" y la
       suite se cortaba entera: un falso al que le falta un método de
       los de verdad no mide el código, mide al falso. */
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null),
      setProperty: (k, v) => { props[k] = v; },
      deleteProperty: k => { delete props[k]; }
    }) },
    Utilities: {
      /* El de Google es un uuid v4: hexadecimal y al azar. El falso
       también, o la prueba mediría otra cosa. */
    getUuid: () => { uuid++; return require('crypto').randomUUID(); },
      base64EncodeWebSafe: s => Buffer.from(String(s)).toString('base64url'),
      /* La de verdad respeta la zona. La falsa también, que es
         justamente lo que hay que medir. */
      formatDate: (fecha, zona, _f) => new Intl.DateTimeFormat('sv-SE', {
        timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(fecha).replace(' ', ' ')
    },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, tryLock: () => true, releaseLock: () => {} }) },
    CacheService: { getScriptCache: () => { const c = caja.__cache || (caja.__cache = {});
      return { get: k => (k in c ? c[k] : null), put: (k, v) => { c[k] = v; } }; } },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: t => ({ texto: t, setMimeType() { return this; } })
    },
    Logger: { log: m => registro.push(String(m)) },
    console
  };
  /* El reloj va adentro del contexto: el vm tiene sus propios
     globales, así que pisar el Date de afuera no lo toca y la
     comprobación de la zona pasaba midiendo la hora de hoy. */
  if (ahora) {
    const real = Date;
    caja.Date = class extends real {
      constructor(...x) { super(...(x.length ? x : [ahora])); }
      static now() { return new real(ahora).getTime(); }
    };
  } else caja.Date = Date;
  vm.createContext(caja);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'evento-nuevo.gs.txt'), 'utf8'), caja);
  const leer = r => JSON.parse(r.texto);
  return {
    hoja, props, registro, caja,
    preparar: () => caja.preparar(),
    post: campos => leer(caja.doPost({ parameter: Object.assign({}, campos) })),
    get:  p => leer(caja.doGet({ parameter: p || {} }))
  };
}

console.log('\n─── preparar(): deja la planilla y la clave listas ───');
{
  const a = cargar();
  const clave = a.preparar();
  es(a.hoja.datos.length === 1, 'escribe la fila de títulos');
  es(a.hoja.datos[0].join('|') === 'Cuándo|Nombre|Confirma',
     'los títulos son los tres de siempre');
  es(typeof clave === 'string' && clave.length >= 12,
     `inventa una clave larga (${clave.length} caracteres)`);
  es(a.props.CLAVE_LISTADO === clave, 'la guarda en las propiedades del proyecto');
  es(a.registro.join('\n').includes(clave), 'y la muestra en el registro, para copiarla');

  /* Correrla dos veces no puede romper nada: el que la corre no sabe
     si ya la corrió. */
  const antes = a.props.CLAVE_LISTADO, filas = a.hoja.datos.length;
  a.preparar();
  es(a.props.CLAVE_LISTADO === antes, 'corrida dos veces NO cambia la clave');
  es(a.hoja.datos.length === filas, 'ni repite los títulos');

  const b = cargar();
  es(b.preparar() !== clave, 'dos eventos distintos no comparten clave');
}

console.log('\n─── la clave elegida a mano ───');
{
  /* Se puede elegir la clave en vez de dejar que la invente la
     planilla. No es lo recomendado —un correo es público y
     adivinable, y esa clave abre la lista entera— pero es decisión
     de quien vende, y si está puesta tiene que ANDAR: una clave que
     se acepta a medias es peor que no tenerla.

     EL DATO DE PRUEBA ES INVENTADO, y no es un detalle de estilo.
     Acá estaba el correo de verdad de la familia de un cliente, de
     cuando esto se escribió. El día que ese correo pasó a ser la
     clave de verdad de su listado —decisión del dueño, 18/10/2026—
     quedó versionada en el repo la llave que abre la lista entera de
     invitados de esa fiesta, con sus nombres y sus comidas.
     Un dato de prueba que es el de un cliente deja de ser de prueba
     el día que ese cliente lo usa. */
  const a = cargar();
  const CLAVE_DE_MENTIRA = 'clave.de.prueba@ejemplo.com';
  a.caja.CLAVE_ELEGIDA = CLAVE_DE_MENTIRA;
  const clave = a.preparar();
  es(clave === CLAVE_DE_MENTIRA, 'preparar() usa la que se eligió');
  es(a.props.CLAVE_LISTADO === clave, 'y la guarda en las propiedades');
  es(a.get({ clave }).error === undefined, 'y con ella se entra al listado');
  es(a.get({ clave: 'otra' }).error === 'clave', 'con otra, no');
  /* Correrla de nuevo no puede cambiarla. */
  a.preparar();
  es(a.props.CLAVE_LISTADO === clave, 'corrida dos veces sigue siendo la misma');
}

console.log('\n─── la clave maestra, y el freno ───');
{
  /* La maestra es la misma para todas las invitaciones y la tiene
     Click Eterno: es para poder abrir el listado de un cliente sin ir
     a buscar su clave. Pedido del dueño el 20/10/2026.
     El valor de verdad NO está acá ni en el repo: vive en la copia
     del editor del dueño y en las propiedades de cada proyecto. Acá
     se prueba con uno inventado — un dato de prueba que es el de un
     cliente deja de ser de prueba el día que el cliente lo usa. */
  const a = cargar();
  const DEL_EVENTO = 'clave.de.prueba@ejemplo.com';
  const MAESTRA = '1234';
  a.caja.CLAVE_ELEGIDA = DEL_EVENTO;
  a.caja.CLAVE_MAESTRA_ELEGIDA = MAESTRA;
  a.preparar();
  es(a.props.CLAVE_MAESTRA === MAESTRA, 'preparar() guarda la maestra');
  es(a.get({ clave: DEL_EVENTO }).error === undefined, 'entra la del evento');
  es(a.get({ clave: MAESTRA }).error === undefined, 'y entra la maestra');
  es(a.get({ clave: '9999' }).error === 'clave', 'y una cualquiera no entra');

  /* EL FRENO. La maestra elegida son cuatro dígitos, o sea diez mil
     combinaciones en una puerta abierta a internet: un script las
     prueba todas en minutos y se lleva la lista de invitados —con
     las comidas, que son datos de salud— de TODOS los clientes.
     El freno no la vuelve larga, la vuelve lenta.
     Se mide con intentos FALLADOS seguidos, que es lo que hace un
     atacante, y se comprueba que el que acierta lo borra: si no, el
     cliente que se equivocó dos veces quedaría castigado. */
  const b = cargar();
  b.caja.CLAVE_ELEGIDA = DEL_EVENTO;
  b.caja.CLAVE_MAESTRA_ELEGIDA = MAESTRA;
  b.preparar();
  let frenado = null;
  for (let i = 0; i < 20 && frenado === null; i++){
    const r = b.get({ clave: '0' + i });
    if (r.error === 'frenado') frenado = i + 1;
  }
  es(frenado !== null && frenado <= 14,
     frenado === null ? 'probando mil claves no frena NUNCA: la puerta se abre a fuerza bruta'
                      : 'a los ' + frenado + ' intentos fallados la puerta se cierra');
  es(b.get({ clave: MAESTRA }).error === 'frenado',
     'y frenada no entra ni la buena: el freno no distingue, por eso dura poco');

  const c = cargar();
  c.caja.CLAVE_ELEGIDA = DEL_EVENTO;
  c.caja.CLAVE_MAESTRA_ELEGIDA = MAESTRA;
  c.preparar();
  c.get({ clave: 'mal' }); c.get({ clave: 'mal' });
  es(c.get({ clave: DEL_EVENTO }).error === undefined,
     'el que se equivoca dos veces y después acierta, entra');
  const d = c.props.FALLOS;
  es(!d, 'y acertar borra la cuenta: no se arrastra de una visita a la otra');
}

console.log('\n─── el invitado confirma ───');
{
  const a = cargar(); a.preparar();
  es(a.post({ Nombre: 'Sofía Pérez', Confirma: 'Sí' }).ok === true, 'entra una confirmación');
  es(a.hoja.datos.length === 2, 'queda una sola fila');
  es(a.hoja.datos[1][1] === 'Sofía Pérez', 'con su nombre en la columna que va');

  es(a.post({ Confirma: 'Sí' }).ok === false, 'sin nombre NO entra');
  es(a.hoja.datos.length === 2, 'y no deja una fila vacía');
}

console.log('\n─── un campo que la planilla no conocía ───');
{
  const a = cargar(); a.preparar();
  a.post({ Nombre: 'Ana', Confirma: 'Sí', 'Menú': 'Vegetariano', 'Canción': 'Cualquiera' });
  es(a.hoja.datos[0].includes('Menú') && a.hoja.datos[0].includes('Canción'),
     'se crean las columnas solas');
  const i = a.hoja.datos[0].indexOf('Menú');
  es(a.hoja.datos[1][i] === 'Vegetariano', 'y el valor cae en la suya');

  /* El que vino antes no tiene por qué tener ese campo. */
  a.post({ Nombre: 'Beto', Confirma: 'Sí' });
  es(a.hoja.datos[2][i] === '' || a.hoja.datos[2][i] === undefined,
     'el que no lo contesta queda vacío, no corrido');
  es(a.hoja.datos[2][1] === 'Beto', 'y su nombre sigue en su columna');
}

console.log('\n─── el que toca dos veces y el que cambia de opinión ───');
{
  const a = cargar(); a.preparar();
  a.post({ Nombre: 'Caro', Confirma: 'Sí' });
  a.post({ Nombre: 'Caro', Confirma: 'Sí' });
  es(a.hoja.datos.length === 2, 'tocar dos veces NO deja dos filas');

  a.post({ Nombre: 'caro', Confirma: 'No' });
  es(a.hoja.datos.length === 2, 'cambiar de opinión tampoco (ni con otra mayúscula)');
  es(a.hoja.datos[1][2] === 'No', 'y queda la respuesta NUEVA');

  a.post({ Nombre: 'Caro Gómez', Confirma: 'Sí' });
  es(a.hoja.datos.length === 3, 'pero otro nombre parecido SÍ es otra persona');
}

console.log('\n─── la hora es la de Rosario, no la de UTC ───');
{
  /* 2 de enero, 01:30 UTC = 1 de enero, 22:30 en Rosario. Con UTC la
     planilla fecharía la confirmación al día siguiente. */
  const a = cargar([], '2027-01-02T01:30:00Z'); a.preparar();
  a.post({ Nombre: 'Tarde', Confirma: 'Sí' });
  const cuando = String(a.hoja.datos[1][0]);
  es(cuando.startsWith('2027-01-01'), `fecha la confirmación el 1, no el 2 (dice "${cuando}")`);
  es(cuando.includes('22:30'), 'y con la hora de acá');
}

console.log('\n─── la puerta del invitado no entrega datos ───');
{
  const a = cargar(); a.preparar();
  a.post({ Nombre: 'Sofía', Confirma: 'Sí', Teléfono: '341 555' });

  const si = a.get({ confirmado: 'Sofía' });
  es(si.ok === true, 'le dice que SÍ llegó la suya');
  es(JSON.stringify(si) === '{"ok":true}', 'y no manda nada más que eso');
  es(!JSON.stringify(si).includes('341'), 'ni un teléfono se escapa por ahí');

  es(a.get({ confirmado: '  sofía ' }).ok === true, 'no se pierde por un espacio o una mayúscula');
  es(a.get({ confirmado: 'Otro' }).ok === false, 'y del que no está dice que no');
}

console.log('\n─── la lista entera pide la clave ───');
{
  const a = cargar(); const clave = a.preparar();
  a.post({ Nombre: 'Uno', Confirma: 'Sí' });
  a.post({ Nombre: 'Dos', Confirma: 'No' });
  a.post({ Nombre: 'Tres', Confirma: 'Sí' });

  const sin = a.get({});
  es(sin.error === 'clave' && !sin.invitados, 'sin clave no devuelve ni una fila');
  const falsa = a.get({ clave: 'cualquiera' });
  es(falsa.error === 'clave' && !falsa.invitados, 'con una clave inventada tampoco');
  es(!JSON.stringify(falsa).includes('Uno'), 'y no se filtra ningún nombre en el error');

  const ok = a.get({ clave });
  es(Array.isArray(ok.invitados) && ok.invitados.length === 3, 'con la clave, los tres');
  es(ok.invitados[0]['Nombre'] === 'Uno', 'con sus columnas por nombre');

  /* Sin la clave puesta, la puerta tiene que decir QUÉ falta: ese
     mensaje es lo que hace que el listado sepa distinguir "la clave
     está mal" de "el Apps Script todavía está a medio armar". */
  const b = cargar([['Cuándo', 'Nombre', 'Confirma']]);
  es(b.get({ clave: 'x' }).error === 'sin_clave_configurada',
     'sin preparar(), avisa que falta correrlo');
}

console.log('\n─── el resumen lo cuenta la planilla ───');
{
  const a = cargar(); const clave = a.preparar();
  [['Uno','Sí'],['Dos','No'],['Tres','sí'],['Cuatro','Confirmo'],
   ['Cinco','no voy'],['Seis','Sí, voy']].forEach(([n,c]) => a.post({ Nombre:n, Confirma:c }));
  const r = a.get({ clave }).resumen;
  es(r.total === 6, 'cuenta los seis');
  es(r.confirmados === 4, `cuenta 4 que van (dio ${r.confirmados})`);
  es(r.no === 2, 'y 2 que no');
  /* "no voy" empieza con "voy" adentro: si el sí se buscara por
     "contiene", contaría como que va y el cliente encarga de más. */
  es(a.get({ clave }).invitados[4]['Confirma'] === 'no voy',
     'y "no voy" sigue escrito tal cual, solo que no cuenta como sí');
  es(a.get({ clave }).columnas.confirma === 'Confirma',
     'y dice con qué columna contó, para que el listado no adivine');
}

/* ── LOS CAMPOS DE VERDAD DE UNA INVITACIÓN ──
   El Apps Script crea cada columna con el nombre del campo que le
   llega, así que lo que decide si la planilla sale bien es cómo se
   llaman los `name=` del formulario. Acá no se escriben a mano: se
   LEEN del HTML y se postean ESOS. Escritos a mano, el día que el
   formulario renombre un campo la prueba seguiría verde posteando
   un nombre que ya no existe — comprobado rompiéndolo a propósito:
   con la primera versión, renombrar el campo no la hacía fallar. */
function camposDe(carpeta) {
  const html = fs.readFileSync(path.join(__dirname, '..', carpeta, 'index.html'), 'utf8');
  const form = (html.match(/<form id="rsvp"[\s\S]*?<\/form>/) || [''])[0];
  const campos = [...form.matchAll(/name="([^"]+)"/g)].map(m => m[1])
                   .filter((v, i, a) => a.indexOf(v) === i);
  return {
    campos,
    /* Los acompañantes no están en el HTML: los dibuja el JS con el
       nombre de columna adentro. Se lee de ahí por el mismo motivo. */
    plantillaInv: (html.match(/const nom = '([^']+)' \+ k/) || [])[1],
    /* Y desde que cada acompañante elige SU comida, hay una columna por
       persona. Antes era una sola para todos: eligiendo "Celíaco" con
       cinco invitados, la planilla decía que los cinco eran celíacos —y
       eso se le pasa al salón tal cual. */
    plantillaCom: (html.match(/, com = '([^']+)' \+ k/) || [])[1],
    /* Estos dos el Apps Script los busca POR NOMBRE para contar y para
       contestarle al invitado si ya está. Renombrarlos no rompe nada a
       la vista: la planilla se llena igual y el resumen da cero. */
    campoNombre:  campos.find(c => /nombre/i.test(c)),
    campoSiNo:    campos.find(c => /confirma/i.test(c)),
    campoCuantos: campos.find(c => /cu[aá]nt/i.test(c))
  };
}

/* Y el recorrido entero, UNA sola vez escrito: la misma fiesta que
   arma el invitado desde el teléfono, contra el .gs.txt de verdad.
   `api` es el script que corresponde (el propio de la invitación o el
   de la planilla central) y `ev` es la pestaña, cuando la hay. Dos
   copias de esto es una que se queda atrás, y la que se queda atrás
   mide la invitación del cliente que ya pagó. */
function puntaAPunta(quien, api, c, ev) {
  const con = x => (ev ? Object.assign({ evento: ev }, x) : x);
  es(!!c.campoNombre && !!c.campoSiNo,
     `${quien}: el formulario manda ${c.campos.length} campos: ${c.campos.join(', ')}`);
  es(!!c.plantillaInv, `y arma los acompañantes como "${c.plantillaInv}N"`);
  es(!!c.plantillaCom, `y la comida de cada uno como "${c.plantillaCom}N"`);

  const clave = api.preparar && !ev ? api.preparar() : null;
  const leer = () => api.get(con(ev ? { clave: MAESTRA_PRUEBA } : { clave }));

  /* Uno que viene, con TODOS los campos que el formulario manda. */
  const viene = {};
  for (const x of c.campos) viene[x] = 'algo';
  viene[c.campoNombre] = 'Juan Pérez';
  viene[c.campoSiNo] = 'Sí';
  if (c.plantillaInv){ viene[c.plantillaInv + '2'] = 'Ana Pérez'; viene[c.plantillaInv + '3'] = 'Luz Pérez'; }
  if (c.plantillaCom){ viene[c.plantillaCom + '2'] = 'Vegetariano'; viene[c.plantillaCom + '3'] = 'Celíaco'; }
  /* Tres personas en una sola respuesta: lo que el resumen tiene que
     contar como TRES y no como una. */
  if (c.campoCuantos) viene[c.campoCuantos] = '3';
  const r1 = api.post(con(viene));
  es(r1.ok === true, `la confirmación ENTRA (contestó ${JSON.stringify(r1).slice(0, 60)})`);
  /* Y uno que NO viene: desde que el formulario deshabilita lo que
     no es suyo, de éste llegan SOLO el nombre y el sí/no. */
  api.post(con({ [c.campoNombre]: 'Carla Gómez', [c.campoSiNo]: 'No' }));

  const hoja = ev ? api.hojas.find(h => h.getName() === ev) : api.hoja;
  es(!!hoja, ev ? `y la fila cae en la pestaña "${ev}" y en ninguna otra`
                : 'y la fila cae en la planilla');
  const titulos = hoja ? hoja.datos[0] : [];
  const faltan = c.campos.filter(x => !titulos.includes(x));
  es(faltan.length === 0, faltan.length
    ? `la planilla no creó la(s) columna(s): ${faltan.join(', ')}`
    : `la planilla creó sola las ${c.campos.length} columnas del formulario`);
  if (c.plantillaInv)
    es(titulos.includes(c.plantillaInv + '2') && titulos.includes(c.plantillaInv + '3'),
       `y las de los acompañantes ("${c.plantillaInv}2", "${c.plantillaInv}3")`);

  const d = leer();
  es(d.resumen && d.resumen.total === 2 && d.resumen.confirmados === 1 && d.resumen.no === 1,
     d.resumen ? `el resumen da 2 · 1 confirmado · 1 que no (dio ${d.resumen.total} · ${d.resumen.confirmados} · ${d.resumen.no})`
               : `el tablero no pudo leer la lista: ${JSON.stringify(d).slice(0, 80)}`);
  if (!d.resumen) return;
  es(d.columnas.confirma === c.campoSiNo,
     `y cuenta por la columna "${c.campoSiNo}", no por "Cuándo"`);
  const carla = d.invitados.find(i => i[c.campoNombre] === 'Carla Gómez');
  if (c.campoCuantos)
    es(carla && !String(carla[c.campoCuantos] || '').trim(),
       `el que no viene NO deja un número en "${c.campoCuantos}": esa es la columna de las mesas`);
  const juan = d.invitados.find(i => i[c.campoNombre] === 'Juan Pérez');
  if (c.plantillaInv)
    es(juan && juan[c.plantillaInv + '2'] === 'Ana Pérez' && juan[c.plantillaInv + '3'] === 'Luz Pérez',
       'y los acompañantes llegan con nombre y apellido, no como un número');
  if (c.plantillaCom)
    es(juan && juan[c.plantillaCom + '2'] === 'Vegetariano' && juan[c.plantillaCom + '3'] === 'Celíaco',
       'y cada uno con SU comida, no la del primero repetida');

  /* ── el número que mira el que arma las mesas ──
     Una respuesta que dice "somos 3" son tres personas. Contada como
     una, el cliente encarga comida para menos gente de la que va: lo
     reportó el dueño con la planilla en la mano —"confirmaron dos
     personas y figura como 1"—. */
  if (c.campoCuantos){
    es(d.resumen.personas === 3,
       `y el resumen dice cuánta GENTE viene, no cuántas respuestas (dio ${d.resumen.personas} de 3)`);
    es(d.resumen.total === 2 && d.resumen.confirmados === 1,
       'sin perder las respuestas: 2 contestaron, 1 viene');
  }
  es(api.get(con({ confirmado: '  juan pérez  ' })).ok === true,
     'y la puerta del invitado lo reconoce con espacios y en minúscula');
}

const MAESTRA_PRUEBA = 'maestra-de-prueba-1234';

/* Las que tienen su PROPIA planilla —Pía, Mia, y desde el 01/11/2026
   Ámbar— corren contra `evento-nuevo.gs.txt`, que es el otro .gs.txt.
   La lista no se escribe acá: son las carpetas de listado que declaran
   su `appsScriptUrl`. Escrita a mano se queda corta el día que una
   fiesta se pasa a planilla propia — que es justo el día en que algo
   se puede haber quedado sin conectar. */
for (const ev of fs.readdirSync(path.join(__dirname, '..'))
       .filter(d => fs.existsSync(path.join(__dirname, '..', d, 'listado', 'index.html')))
       .filter(d => /appsScriptUrl: "https/.test(fs.readFileSync(
         path.join(__dirname, '..', d, 'listado', 'index.html'), 'utf8')))) {
  const suyo = path.join(__dirname, '..', ev, 'index.html');
  /* El formulario de Pía no vive en su raíz sino en pia/nueva: sin
     form que leer no hay nada que postear, y eso se DICE en vez de
     inventar una falla. */
  if (!fs.existsSync(suyo) || !/<form id="rsvp"/.test(fs.readFileSync(suyo, 'utf8'))) {
    bien(`(${ev} tiene planilla propia y su formulario no está en ${ev}/index.html: no se mide acá)`);
    continue;
  }
  console.log(`\n─── de punta a punta: ${ev} con su propia planilla ───`);
  /* Con planilla propia, `CONFIG.evento` tiene que estar VACÍO: con
     las dos puestas la confirmación se va a la central y la fila cae
     en otro archivo, sin un solo error a la vista. */
  const dice = (fs.readFileSync(suyo, 'utf8').match(/evento *: *"([^"]*)"/) || [])[1];
  es(!dice, dice
    ? `${ev} tiene su propia planilla y además CONFIG.evento = "${dice}": la fila se va a la central`
    : `${ev} no apunta a la planilla central, como corresponde`);
  puntaAPunta(ev, cargar(), camposDe(ev));
}

/* ════════════════════════════════════════════════════════════════
   LA PLANILLA CENTRAL · apps-script/planilla-central.gs.txt

   Una sola planilla y un solo Apps Script para TODAS las
   invitaciones, con una pestaña por fiesta. Es lo que hace que
   agregar una tarjeta nueva no cueste seis clics en la interfaz de
   Google.

   Lo que hay que medir acá no es que guarde una fila —eso ya está
   medido arriba— sino lo ÚNICO que trae tener a todos los clientes
   adentro del mismo archivo: que no se mezclen. Una fuga ahí no tira
   ningún error, se ve como un listado perfecto con la gente de otra
   fiesta.
   ════════════════════════════════════════════════════════════════ */

function cargarCentral(opciones = {}) {
  const hojas = [];
  const props = Object.assign({}, opciones.props || {});
  const registro = [];
  let pedidosLista = 0;
  const libro = {
    getUrl: () => 'https://docs.google.com/spreadsheets/d/FALSA/edit',
    getName: () => 'Click Eterno · Confirmaciones (falsa)',
    getSheets: () => hojas.slice(),
    getSheetByName: n => hojas.find(h => h.getName() === n) || null,
    insertSheet(n) { const h = hojaFalsa([], n); hojas.push(h); return h; }
  };
  const caja = {
    SpreadsheetApp: { getActiveSpreadsheet: () => libro },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null),
      setProperty: (k, v) => { props[k] = v; },
      deleteProperty: k => { delete props[k]; }
    }) },
    /* El script le pregunta al SITIO qué fiestas existen. El falso
       contesta lo que le diga la prueba — y puede contestar que se
       cayó, que es justamente el caso que hay que medir. */
    UrlFetchApp: { fetch: () => {
      pedidosLista++;
      if (opciones.sitioCaido) throw new Error('sin red');
      return {
        getResponseCode: () => opciones.codigo || 200,
        getContentText: () => JSON.stringify({ eventos: opciones.eventos || ['almi15'] })
      };
    } },
    Utilities: {
      getUuid: () => require('crypto').randomUUID(),
      formatDate: (fecha, zona) => new Intl.DateTimeFormat('sv-SE', {
        timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(fecha)
    },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: t => ({ texto: t, setMimeType() { return this; } })
    },
    Logger: { log: m => registro.push(String(m)) },
    Date, console
  };
  vm.createContext(caja);
  let fuente = fs.readFileSync(
    path.join(__dirname, '..', 'apps-script', 'planilla-central.gs.txt'), 'utf8');
  /* La maestra va en la copia del editor del dueño, nunca en el repo:
     acá se la pone la prueba, igual que él. */
  if (opciones.maestra)
    fuente = fuente.replace(/var CLAVE_MAESTRA_ELEGIDA = '';/,
                            "var CLAVE_MAESTRA_ELEGIDA = " + JSON.stringify(opciones.maestra) + ";");
  /* Y el piso de fiestas escrito en el código: la prueba lo cambia para
     poder medir una fiesta que NO está en ninguna de las dos listas. */
  if (opciones.enElCodigo)
    fuente = fuente.replace(/var EVENTOS_EN_EL_CODIGO = \[[^\]]*\];/,
                            "var EVENTOS_EN_EL_CODIGO = " + JSON.stringify(opciones.enElCodigo) + ";");
  /* Lo mismo con la clave que eligió un cliente. */
  if (opciones.elegidas)
    fuente = fuente.replace(/var CLAVES_ELEGIDAS = \{\n\};/,
                            "var CLAVES_ELEGIDAS = " + JSON.stringify(opciones.elegidas) + ";");
  vm.runInContext(fuente, caja);
  const leer = r => JSON.parse(r.texto);
  return {
    libro, hojas, props, registro, caja,
    get pedidosLista() { return pedidosLista; },
    preparar: () => caja.preparar(),
    post: campos => leer(caja.doPost({ parameter: Object.assign({}, campos) })),
    get:  p => leer(caja.doGet({ parameter: p || {} })),
    /* La clave de una fiesta, como la leería el dueño: entrando con la
       maestra. NO se va a buscar a las propiedades, que sería medir por
       adentro un camino que en la realidad no existe. */
    claveDe: (ev, maestra) => leer(caja.doGet({ parameter: { evento: ev, clave: maestra } })).claveEvento
  };
}

console.log('\n─── ninguna clave de verdad queda versionada ───');
{
  /* Las claves —la maestra y la que elige un cliente— viven en la
     copia del editor del dueño, nunca acá: UNA CLAVE VERSIONADA ES
     UNA CLAVE PÚBLICA, y lo que abre no es un correo sino la lista
     entera de invitados de una fiesta, con sus nombres y sus comidas.
     Ya costó caro una vez y lo agarró un `git grep` a mano, no una
     prueba: por eso ahora es una prueba.
     Y sacarlo del archivo después NO lo saca del historial: lo único
     que lo saca de verdad es cambiar la clave. Así que esto tiene que
     fallar ANTES de que el commit exista.
     No hace falta saber ninguna clave para medirlo: lo que se exige
     es que lo versionado esté VACÍO. */
  for (const archivo of ['evento-nuevo.gs.txt', 'planilla-central.gs.txt']) {
    const fuente = fs.readFileSync(
      path.join(__dirname, '..', 'apps-script', archivo), 'utf8');
    for (const [, nombre, valor] of
         fuente.matchAll(/^var (CLAVE[A-Z_]*) = '([^']*)';/gm))
      es(valor === '', valor === ''
        ? `${archivo}: ${nombre} va vacía, como tiene que ir`
        : `${archivo}: ${nombre} tiene una clave ESCRITA — eso la hace pública`);
    const mapa = (fuente.match(/^var (CLAVES_ELEGIDAS) = \{([\s\S]*?)^\};/m) || []);
    if (mapa[1])
      es(!/:/.test(mapa[2]), !/:/.test(mapa[2])
        ? `${archivo}: CLAVES_ELEGIDAS va vacío, como tiene que ir`
        : `${archivo}: CLAVES_ELEGIDAS tiene la clave de un cliente escrita`);
  }
}

console.log('\n─── la planilla central: preparar() ───');
{
  const a = cargarCentral({ maestra: 'clave-maestra-de-prueba' });
  es(a.preparar() === 'listo', 'preparar() deja la maestra puesta');
  es(a.props.CLAVE_MAESTRA === 'clave-maestra-de-prueba',
     'la guarda en las propiedades del proyecto, no en el código');
  /* El permiso de "servicio externo" se pide en el editor, con alguien
     mirando. Pedido la primera noche que un invitado confirme, no hay
     quién lo acepte y la confirmación se pierde. */
  es(a.pedidosLista > 0, 'y toca la lista de fiestas ahí, para que el permiso se pida en el editor');

  const b = cargarCentral({});
  es(b.preparar() !== 'listo', 'sin la maestra puesta, lo DICE en vez de dar por listo');

  /* Si la lista de fiestas no se puede leer, NINGUNA confirmación de
     una fiesta nueva entra. Eso no se ve por ningún lado hasta que un
     cliente avisa que su fila no está, así que preparar() lo dice. */
  const c = cargarCentral({ maestra: 'm', sitioCaido: true, enElCodigo: [] });
  es(c.preparar() !== 'listo', 'si no pudo leer la lista de fiestas, tampoco da por listo');
  es(c.registro.join(' ').toLowerCase().indexOf('no se pudo leer la lista del sitio') !== -1,
     'y lo escribe en el registro, que es lo único que mira una persona');
}

console.log('\n─── la maestra entra sin volver a correr preparar() ───');
{
  /* Pasó de verdad: el dueño puso la maestra en el editor, implementó,
     y el listado le decía "clave incorrecta" con la clave bien. La
     maestra vivía SÓLO en las propiedades y ahí la escribe preparar(),
     que es un paso aparte. Es la misma trampa que ya estaba resuelta
     para la clave que elige un cliente (se mira en claveDe_), aplicada
     a medias. */
  const a = cargarCentral({ maestra: 'mil-seiscientos', eventos: ['almi15'] });
  const r = a.get({ evento: 'almi15', clave: 'mil-seiscientos' });
  es(!r.error, 'escrita en el código, la puerta abre sin que nadie corra nada');
  es(a.props.CLAVE_MAESTRA === undefined,
     'y no hizo falta que estuviera guardada en las propiedades');

  /* Y cambiarla tiene que dejar de valer la vieja en el momento: si la
     propiedad ganara, la clave de antes seguiría abriendo para
     siempre. */
  const b = cargarCentral({ maestra: 'la-nueva', eventos: ['almi15'],
                            props: { CLAVE_MAESTRA: 'la-vieja' } });
  es(!b.get({ evento: 'almi15', clave: 'la-nueva' }).error, 'la nueva abre');
  es(b.get({ evento: 'almi15', clave: 'la-vieja' }).error === 'clave',
     'y la vieja deja de abrir, aunque siga guardada');
}

console.log('\n─── la pestaña se crea sola, pero sólo si la fiesta existe ───');
{
  const a = cargarCentral({ maestra: 'mmmm', eventos: ['almi15'] });
  es(a.post({ Nombre: 'Juan', Confirma: 'Sí' }).error === 'sin_evento',
     'sin decir de qué fiesta, no entra');
  es(a.hojas.length === 0, 'y no deja ninguna pestaña hecha');

  /* El agujero que cierra la lista: la dirección /exec está a la vista
     de cualquiera que abra una invitación, así que sin lista alcanza
     con mandar nombres inventados para llenar la planilla de pestañas
     basura — y el día que esté llena, la fiesta de verdad no puede
     crear la suya. */
  es(a.post({ evento: 'fiesta-trucha', Nombre: 'X', Confirma: 'Sí' }).error === 'evento_desconocido',
     'una fiesta que no está en la lista NO crea pestaña');
  es(a.hojas.length === 0, 'y la planilla sigue sin pestañas');

  es(a.post({ evento: 'almi15', Nombre: 'Juan Pérez', Confirma: 'Sí' }).ok === true,
     'la que SÍ está en la lista entra');
  es(a.hojas.length === 1 && a.hojas[0].getName() === 'almi15',
     'y se le crea su pestaña, con el nombre de la fiesta');
  es(a.hojas[0].datos[0].join('|') === 'Cuándo|Nombre|Confirma',
     'con los títulos de siempre');
  /* `evento` dice a qué pestaña va: como columna sería lo mismo
     repetido en todas las filas, que es el relleno que el dueño ya
     sacó del listado. */
  es(!a.hojas[0].datos[0].includes('evento'),
     'y "evento" NO queda de columna: no es una respuesta de nadie');

  /* El nombre viene de una página pública: es un dato, no una orden. */
  for (const feo of ['../otra', 'almi 15', 'a:b', 'x'.repeat(60), 'ALMI15/..'])
    es(a.post({ evento: feo, Nombre: 'X', Confirma: 'Sí' }).error === 'evento_desconocido'
       || a.post({ evento: feo, Nombre: 'X', Confirma: 'Sí' }).error === 'sin_evento',
       `un nombre de fiesta sucio no toca nada: ${JSON.stringify(feo).slice(0, 20)}`);
  es(a.hojas.length === 1, 'después de todo eso sigue habiendo UNA sola pestaña');
}

console.log('\n─── dos clientes en la misma planilla no se mezclan ───');
{
  const M = 'maestra-de-prueba';
  const a = cargarCentral({ maestra: M, eventos: ['almi15', 'otra15'] });
  a.preparar();
  a.post({ evento: 'almi15', Nombre: 'Juan Pérez', Confirma: 'Sí', 'Cuántos': '3' });
  a.post({ evento: 'otra15', Nombre: 'Ana Gómez',  Confirma: 'Sí', 'Cuántos': '2' });

  const kA = a.claveDe('almi15', M), kB = a.claveDe('otra15', M);
  es(!!kA && !!kB && kA !== kB, 'cada fiesta tiene SU clave, y no es la misma');
  /* Para pasársela al cliente no hay que entrar al editor de Apps
     Script: viene escrita al abrir su listado con la maestra. */
  es(a.get({ evento: 'almi15', clave: M }).claveEvento === kA,
     'y con la maestra se la puede leer, sin entrar al editor');
  es(a.get({ evento: 'almi15', clave: kA }).claveEvento === undefined,
     'con la clave del evento NO viene: ahí ya la tiene quien pregunta');

  const listaA = a.get({ evento: 'almi15', clave: kA });
  es(listaA.invitados.length === 1 && listaA.invitados[0].Nombre === 'Juan Pérez',
     'el listado de una fiesta trae SOLO su gente');
  es(JSON.stringify(listaA).indexOf('Ana Gómez') === -1,
     'y ni de casualidad la del cliente de al lado');
  es(listaA.resumen.personas === 3,
     'y el resumen cuenta la gente de ESA fiesta (dio ' + listaA.resumen.personas + ')');

  es(a.get({ evento: 'otra15', clave: kA }).error === 'clave',
     'la clave de un cliente NO abre el listado de otro');
  es(a.get({ evento: 'almi15', clave: M }).invitados.length === 1 &&
     a.get({ evento: 'otra15', clave: M }).invitados.length === 1,
     'la maestra abre los dos, cada uno con lo suyo');

  /* La puerta del invitado también es por fiesta. Sin esto, "¿ya
     confirmé?" contestaría que sí en una fiesta a la que nunca fue —y
     la invitación le escondería el formulario. */
  es(a.get({ evento: 'almi15', confirmado: '  juan pérez  ' }).ok === true,
     'el invitado pregunta si llegó lo suyo, con espacios y en minúscula');
  es(a.get({ evento: 'otra15', confirmado: 'Juan Pérez' }).ok === false,
     'y en la fiesta de al lado NO figura');
}

console.log('\n─── dondeEsta(): el enlace a cada pestaña, desde el editor ───');
{
  /* Pasó: las filas estaban guardadas, el listado las mostraba, y no se
     encontraba la pestaña. Esto se corre en el editor y devuelve el
     enlace parado en cada una. */
  const a = cargarCentral({ maestra: 'm', eventos: ['almi15', 'otra15'] });
  a.post({ evento: 'almi15', Nombre: 'Ana', Confirma: 'Sí' });
  a.post({ evento: 'otra15', Nombre: 'Beto', Confirma: 'Sí' });
  a.caja.dondeEsta();
  const log = a.registro.join('\n');
  es(log.indexOf('Planilla: ') !== -1, 'dice en qué archivo escribe');
  es(/Pesta\u00f1a "almi15"[\s\S]*#gid=\d+/.test(log),
     'y da el enlace parado en la pestaña de cada fiesta');
  es(log.indexOf('otra15') !== -1, 'las lista todas, no sólo una');
  /* Y no se queda callado si el script no está adentro de una planilla:
     eso es exactamente el caso en que nada funciona. */
  const sola = cargarCentral({ maestra: 'm' });
  sola.caja.SpreadsheetApp.getActiveSpreadsheet = () => null;
  sola.caja.dondeEsta();
  es(sola.registro.join(' ').indexOf('no está adentro') !== -1,
     'y si el script no está adentro de una planilla, lo dice');
}

console.log('\n─── con la maestra, el listado dice DÓNDE está la planilla ───');
{
  /* Pasó: las confirmaciones estaban guardadas, el listado las
     mostraba, y no se encontraba en qué archivo de Drive — se estaba
     mirando otra pestaña. El listado lee de la planilla y de ningún
     otro lado, así que si muestra filas, están ahí. */
  const a = cargarCentral({ maestra: 'm', eventos: ['almi15'] });
  a.post({ evento: 'almi15', Nombre: 'Ana', Confirma: 'Sí' });

  const conM = a.get({ evento: 'almi15', clave: 'm' });
  es(/^https:\/\/docs\.google\.com\//.test(conM.planilla || ''),
     'con la maestra viene el enlace a la planilla');
  es(/#gid=\d+$/.test(conM.planilla || ''),
     'y parado en la pestaña de ESA fiesta, no en la primera');

  /* Nunca con la clave del cliente: no puede abrirla, sería un enlace
     muerto en su pantalla. */
  const conCliente = a.get({ evento: 'almi15', clave: a.claveDe('almi15', 'm') });
  es(!conCliente.error, 'el cliente entra con la suya');
  es(conCliente.planilla === undefined, 'y a él NO se le manda el enlace a la planilla');
}

console.log('\n─── el freno de intentos es POR FIESTA ───');
{
  const M = 'maestra-de-prueba';
  const a = cargarCentral({ maestra: M, eventos: ['almi15', 'otra15'] });
  a.preparar();
  a.post({ evento: 'almi15', Nombre: 'Juan', Confirma: 'Sí' });
  a.post({ evento: 'otra15', Nombre: 'Ana',  Confirma: 'Sí' });
  const kB = a.claveDe('otra15', M);

  /* Con una planilla por cliente, un freno global era el freno de ese
     cliente. Con UNA planilla para todos, un freno global es un
     desconocido dejando a TODOS los clientes afuera de su listado con
     doce intentos fallados. */
  for (let i = 0; i < 14; i++) a.get({ evento: 'almi15', clave: 'no-es' });
  es(a.get({ evento: 'almi15', clave: 'no-es' }).error === 'frenado',
     'doce fallos seguidos cierran la puerta de ESA fiesta');
  const otra = a.get({ evento: 'otra15', clave: kB });
  es(Array.isArray(otra.invitados),
     'y el cliente de al lado entra igual: el freno no es de toda la planilla');
}

console.log('\n─── si el sitio no contesta, la fiesta sigue ───');
{
  /* La lista de fiestas vive en el sitio nuestro. Si se cae justo la
     noche de una fiesta, lo que NO puede pasar es que el invitado no
     pueda confirmar. */
  const a = cargarCentral({ maestra: 'm', eventos: ['almi15'] });
  a.post({ evento: 'almi15', Nombre: 'Juan', Confirma: 'Sí' });
  es(a.hojas.length === 1, 'con el sitio en pie, la pestaña se crea');

  const caido = cargarCentral({ maestra: 'm', sitioCaido: true,
                                props: { 'EVENTOS_CACHE': JSON.stringify(['almi15']) } });
  es(caido.post({ evento: 'almi15', Nombre: 'Ana', Confirma: 'Sí' }).ok === true,
     'caído el sitio, vale la última copia de la lista que teníamos');

  /* Lo que SÍ tiene que entrar con el sitio caído y sin copia: la
     fiesta que está escrita en el código. Esto es lo que faltaba y
     costó una confirmación perdida con la planilla vacía: la lista
     vivía afuera y era lo único que habilitaba una pestaña nueva. */
  const piso = cargarCentral({ maestra: 'm', sitioCaido: true,
                               enElCodigo: ['almi15'] });
  es(piso.post({ evento: 'almi15', Nombre: 'Ana', Confirma: 'Sí' }).ok === true,
     'sin sitio y sin copia, la fiesta escrita en el código entra igual');

  /* Y lo que NO: una fiesta que no está en ninguna de las dos listas.
     Es lo único que impide que cualquiera con la dirección /exec llene
     la planilla de pestañas basura. */
  const nunca = cargarCentral({ maestra: 'm', sitioCaido: true,
                                enElCodigo: ['almi15'] });
  es(nunca.post({ evento: 'colada15', Nombre: 'Ana', Confirma: 'Sí' }).error === 'evento_desconocido',
     'y la que no está en ninguna de las dos listas no crea nada');

  /* preparar() lo tiene que DECIR, aunque el piso del código salve la
     noche: si la lista del sitio no se lee, una fiesta nueva no va a
     poder crear su pestaña y nadie se enteraría. */
  const muda = cargarCentral({ maestra: 'm', sitioCaido: true,
                               enElCodigo: ['almi15'] });
  es(muda.preparar() !== 'listo',
     'y preparar() no da por listo que la lista del sitio no se lea');

  /* Una pestaña que ya existe anda pase lo que pase con la lista: la
     lista sólo decide si se CREA. */
  const viva = cargarCentral({ maestra: 'm', sitioCaido: true });
  viva.libro.insertSheet('almi15').appendRow(['Cuándo', 'Nombre', 'Confirma']);
  es(viva.post({ evento: 'almi15', Nombre: 'Ana', Confirma: 'Sí' }).ok === true,
     'y la fiesta que ya tenía su pestaña recibe igual, con el sitio caído');
}

console.log('\n─── la clave que elige el cliente ───');
{
  /* Dato de prueba INVENTADO: el de un cliente de verdad versionado
     en el repo es la llave de su lista de invitados. Ya pasó. */
  const M = 'maestra-de-prueba', SUYA = 'clave.de.prueba@ejemplo.com';
  const a = cargarCentral({ maestra: M, eventos: ['almi15', 'otra15'],
                            elegidas: { almi15: SUYA } });
  a.preparar();
  a.post({ evento: 'almi15', Nombre: 'Juan', Confirma: 'Sí' });
  a.post({ evento: 'otra15', Nombre: 'Ana',  Confirma: 'Sí' });

  es(Array.isArray(a.get({ evento: 'almi15', clave: SUYA }).invitados),
     'la clave que eligió el cliente abre su listado');
  es(a.claveDe('almi15', M) === SUYA,
     'y es la que la planilla da por buena, no una inventada al lado');
  /* Si la elegida se mirara sólo en preparar(), escribirla sin volver
     a correrla dejaría puesta la inventada: le pasaríamos al cliente
     una clave que no abre, sin un solo error a la vista. */
  const b = cargarCentral({ maestra: M, eventos: ['almi15'],
                            elegidas: { almi15: SUYA } });
  b.post({ evento: 'almi15', Nombre: 'Juan', Confirma: 'Sí' });
  es(Array.isArray(b.get({ evento: 'almi15', clave: SUYA }).invitados),
     'y abre aunque no se haya vuelto a correr preparar()');

  es(a.get({ evento: 'otra15', clave: SUYA }).error === 'clave',
     'y NO abre el listado del cliente de al lado');

  /* El caso que de verdad pasa: la clave es un correo y el que la
     escribe en un iPhone se come una mayúscula o un espacio. */
  es(Array.isArray(a.get({ evento: 'almi15', clave: '  Clave.De.Prueba@Ejemplo.com ' }).invitados),
     'con mayúsculas y espacios de más entra igual: la escribe un dedo');
  es(a.get({ evento: 'almi15', clave: SUYA + 'x' }).error === 'clave',
     'pero una letra de más no');
}

/* ── CADA INVITACIÓN DE LA PLANILLA CENTRAL, DE PUNTA A PUNTA ──
   Hasta acá el recorrido completo se medía SÓLO con los campos de
   mia15, que tiene su propio Apps Script. Las que van contra la
   planilla central —hoy almi15, facuymaxi y ambar15— no se medían
   nunca: si una renombrara un campo, o su carpeta no estuviera
   habilitada, el invitado confirmaría, la pantalla diría "listo" y
   la fila no existiría. Eso no tira ningún error y se descubre con
   el salón lleno.
   La lista NO se escribe acá: sale de lib/planillas.json, que es la
   misma que lee el Apps Script. Escrita a mano, se queda corta sola
   el día que entra una invitación nueva — que es justo el día en que
   algo se puede haber quedado sin conectar. */
{
  const listaReal = JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', 'lib', 'planillas.json'), 'utf8')).eventos;
  for (const ev of listaReal) {
    const carpeta = path.join(__dirname, '..', ev, 'index.html');
    if (!fs.existsSync(carpeta)) {
      es(false, `${ev} está en lib/planillas.json y no tiene carpeta: su confirmación no entra`);
      continue;
    }
    console.log(`\n─── de punta a punta: ${ev} contra la planilla central ───`);
    /* De qué pestaña se declara la invitación, leído de SU html y no
       dado por la carpeta: con `CONFIG.evento` vacío la confirmación
       sale sin decir de qué fiesta es, la planilla contesta
       `sin_evento` y el invitado ve un error que no es suyo. Dando por
       hecho el nombre de la carpeta, esta prueba pasaría igual con la
       invitación desconectada. */
    const suyo = (fs.readFileSync(carpeta, 'utf8')
                    .match(/evento *: *"([^"]*)"/) || [])[1];
    es(suyo === ev, suyo === ev
      ? `${ev} dice ser la pestaña "${suyo}"`
      : `${ev} está en la lista pero su CONFIG.evento dice "${suyo || ''}": la confirmación no entra`);
    const api = cargarCentral({ maestra: MAESTRA_PRUEBA, eventos: listaReal });
    puntaAPunta(ev, api, camposDe(ev), suyo || ev);
    /* Y la otra mitad de tener a todos adentro del mismo archivo: que
       la fiesta de al lado no vea nada de ésta. */
    const otra = listaReal.find(x => x !== ev);
    if (otra)
      es(api.get({ evento: otra, clave: MAESTRA_PRUEBA }).invitados.length === 0,
         `y en "${otra}" no figura ni una de sus filas`);
  }
}

/* ══════════ EL PANEL: familias y mesas (02/12/2026) ══════════
   El panel nuevo escribe en la planilla (agregar familia, armar mesas,
   sentar). Escribir es abrir otra puerta: tiene que pedir la clave igual
   que la lectura, y una planilla de antes —sin pestañas de familias— no
   se puede romper por recibir lo nuevo. */
console.log('\n─── el panel: familias y mesas ───');
{
  const api = cargar([['Cuándo', 'Nombre', 'Confirma']]);
  /* El libro de verdad tiene getSheetByName e insertSheet; el de
     `cargar` no, a propósito: así se probó arriba que el código de
     antes no las necesita. Acá se las damos. */
  const pestañas = {};
  const libro = { getSheets: () => [api.hoja], getSheetByName: n => pestañas[n] || null,
                  insertSheet: n => (pestañas[n] = hojaFalsa([], n)) };
  api.caja.SpreadsheetApp.getActiveSpreadsheet = () => libro;
  api.caja.PropertiesService.getScriptProperties().setProperty('CLAVE_LISTADO', 'la-clave');

  const sinClave = api.get({ accion: 'familia', nombre: 'Familia Intrusa', lugares: '3' });
  es(sinClave.error === 'clave' && !pestañas.Familias, 'sin la clave no se puede cargar una familia');
  let r = api.get({ clave: 'la-clave' });
  es(Array.isArray(r.familias) && r.familias.length === 0 && Array.isArray(r.mesas) && r.version === 3,
     'la lectura avisa que sabe de familias (lista vacía y versión 2)');

  r = api.get({ clave: 'la-clave', accion: 'familia', nombre: 'Familia Benítez', lugares: '4', tel: '341 555-1234' });
  es(r.ok && /^[0-9a-f]{6}$/.test(r.id), 'agrega una familia y le da un código de seis letras: ' + r.id);
  const idB = r.id;
  const idC = api.get({ clave: 'la-clave', accion: 'familia', nombre: '=HYPERLINK("x")', lugares: '99' }).id;
  let fams = api.get({ clave: 'la-clave' }).familias;
  es(fams.length === 2 && fams[0].nombre === 'Familia Benítez' && fams[0].lugares === 4 && fams[0].tel === '341 555-1234',
     'la vuelve a leer con su nombre, sus lugares y su teléfono');
  const c = fams.find(f => f.id === idC);
  es(c && c.nombre.startsWith("'=") && c.lugares === 30,
     'un nombre que empieza con "=" no se vuelve fórmula, y los lugares tienen tope (30)');

  r = api.get({ clave: 'la-clave', accion: 'mesa', nombre: 'Mesa principal', lugares: '8', principal: '1' });
  const idM = r.id;
  api.get({ clave: 'la-clave', accion: 'sentar', id: idB, mesa: idM });
  let todo = api.get({ clave: 'la-clave' });
  es(todo.mesas.length === 1 && todo.mesas[0].principal === true && todo.mesas[0].lugares === 8,
     'crea la mesa principal con sus lugares');
  es(todo.familias.find(f => f.id === idB).mesa === idM, 'y sienta a la familia en esa mesa');

  api.get({ clave: 'la-clave', accion: 'familia', id: idB, nombre: 'Familia Benítez Ruiz', lugares: '5', tel: '' });
  todo = api.get({ clave: 'la-clave' });
  const b = todo.familias.find(f => f.id === idB);
  es(todo.familias.length === 2 && b.nombre === 'Familia Benítez Ruiz' && b.lugares === 5 && b.mesa === idM,
     'editarla cambia sus datos sin duplicarla ni sacarla de su mesa');

  api.get({ clave: 'la-clave', accion: 'borrarMesa', id: idM });
  todo = api.get({ clave: 'la-clave' });
  es(todo.mesas.length === 0 && todo.familias.find(f => f.id === idB).mesa === '',
     'borrar la mesa deja a sus familias sin mesa (no las borra)');
  api.get({ clave: 'la-clave', accion: 'borrarFamilia', id: idC });
  es(api.get({ clave: 'la-clave' }).familias.length === 1, 'y borrar una familia la saca de la lista');

  /* La invitación devuelve el código en "Familia": la planilla lo guarda
     como cualquier otra columna. */
  api.post({ Nombre: 'Ana Benítez', Confirma: 'Sí', 'Cuántos': '3', Familia: idB });
  const fila = api.get({ clave: 'la-clave' }).invitados.find(i => i.Nombre === 'Ana Benítez');
  es(fila && fila.Familia === idB, 'la confirmación que llega con el link de la familia guarda su código');
  es(api.get({ clave: 'la-clave', accion: 'cualquiera' }).error === 'accion', 'una acción que no existe se rechaza');
}

/* ══════════ PERSONAS sentadas (invitados individuales) ══════════
   La planilla guarda a cada persona con su mesa. Una persona se busca por
   código, o por nombre y familia si el panel todavía no lo conoce: así no
   se duplica nadie aunque se toque dos veces. */
console.log('\n─── personas: invitados individuales ───');
{
  const api = cargar([['Cuándo', 'Nombre', 'Confirma']]);
  const pestañas = {};
  const libro = { getSheets: () => [api.hoja], getSheetByName: n => pestañas[n] || null,
                  insertSheet: n => (pestañas[n] = hojaFalsa([], n)) };
  api.caja.SpreadsheetApp.getActiveSpreadsheet = () => libro;
  api.caja.PropertiesService.getScriptProperties().setProperty('CLAVE_LISTADO', 'la-clave');
  const k = { clave: 'la-clave' };

  let r = api.get(Object.assign({ accion: 'sentarPersona', id: '', nombre: 'Ana Benítez', familia: 'a1b2c3', mesa: 'm1' }, k));
  es(r.ok && /^[0-9a-f]{6}$/.test(r.id), 'sentar a una persona la crea en la pestaña Personas con su código');
  const id = r.id;
  let lista = api.get(k).personas;
  es(lista.length === 1 && lista[0].nombre === 'Ana Benítez' && lista[0].familia === 'a1b2c3' && lista[0].mesa === 'm1',
     'y la lectura la trae con nombre, familia y mesa');

  api.get(Object.assign({ accion: 'sentarPersona', id: '', nombre: 'ana benítez', familia: 'a1b2c3', mesa: 'm2' }, k));
  lista = api.get(k).personas;
  es(lista.length === 1 && lista[0].mesa === 'm2', 'sin código, la busca por nombre y familia: cambia la mesa y no se duplica');

  api.get(Object.assign({ accion: 'sentarPersona', id, nombre: 'Ana Benítez', familia: 'a1b2c3', mesa: '' }, k));
  lista = api.get(k).personas;
  es(lista.length === 1 && lista[0].mesa === '', 'con su código, la quita de la mesa sin tocar el resto');

  api.get(Object.assign({ accion: 'persona', id: '', nombre: 'Lucas Ruiz', familia: '' }, k));
  api.get(Object.assign({ accion: 'sentarPersona', id: '', nombre: 'Pedro, Suelto', familia: '', mesa: 'm1' }, k));
  lista = api.get(k).personas;
  es(lista.length === 3, 'un invitado suelto (sin familia) se guarda igual');

  r = api.get(Object.assign({ accion: 'borrarPersona', id }, k));
  es(r.ok && api.get(k).personas.length === 2, 'borrar a una persona la saca de la lista y no toca a las demás');
  es(api.get(Object.assign({ accion: 'sentarPersona', id: '', nombre: 'x', familia: '', mesa: '' }, { clave: 'mala' })).error === 'clave',
     'sin la clave no se puede sentar a nadie');
}

/* La invitación: el `?f=` del link vuelve como "Familia". Se exige en
   las que tienen el PANEL DE LA FIESTA como listado (las demás siguen
   con el de siempre, a pedido del dueño: "no tocar todas las otras"). */
console.log('\n─── las invitaciones con panel devuelven el código de la familia ───');
{
  const raiz = path.join(__dirname, '..');
  const conPanel = [], faltan = [];
  for (const c of fs.readdirSync(raiz)) {
    const l = path.join(raiz, c, 'listado', 'index.html'), f = path.join(raiz, c, 'index.html');
    if (!fs.existsSync(l) || !fs.existsSync(f)) continue;
    if (!/id="v-invitados"/.test(fs.readFileSync(l, 'utf8'))) continue;
    conPanel.push(c);
    if (!/fd\.set\('Familia', fam\)/.test(fs.readFileSync(f, 'utf8'))) faltan.push(c);
  }
  es(conPanel.length > 0 && faltan.length === 0, faltan.length ? 'tienen panel y no devuelven la familia: ' + faltan.join(', ')
     : conPanel.length + ' con panel, y todas devuelven la familia del link (' + conPanel.join(', ') + ')');
}

/* ══════════ LAS CANCIONES ("¡Vos elegís la música!", 04/12/2026) ══════════
   Misma planilla, pestaña propia. La puerta de sugerir es abierta y la de
   aprobar tiene clave; y nada de esto puede tocar las respuestas. */
console.log('\n─── las canciones: sugerir, aprobar y no perder asistencias ───');
{
  const api = cargar([['Cuándo', 'Nombre', 'Confirma'], ['2026-12-03 10:00', 'Ana Pérez', 'Sí']]);
  const pestañas = {};
  const libro = { getSheets: () => [api.hoja], getSheetByName: n => pestañas[n] || null,
                  insertSheet: n => (pestañas[n] = hojaFalsa([], n)) };
  api.caja.SpreadsheetApp.getActiveSpreadsheet = () => libro;
  api.caja.PropertiesService.getScriptProperties().setProperty('CLAVE_LISTADO', 'la-clave');

  let r = api.get({ accion: 'sugerir', cancion: 'De música ligera', artista: 'Soda Stereo', quien: 'Lu' });
  es(r.ok === true && pestañas.Canciones && pestañas.Canciones.datos.length === 2,
     'sin clave se puede sugerir una canción y se crea la pestaña sola');
  es(api.hoja.datos.length === 2 && api.hoja.datos[1][1] === 'Ana Pérez',
     'las respuestas de asistencia que ya estaban no se tocan');
  r = api.get({ accion: 'sugerir', cancion: 'de musica ligera!', artista: 'SODA stereo' });
  es(r.ok && r.duplicada && pestañas.Canciones.datos.length === 2, 'la misma canción con otras mayúsculas o acentos no se repite');
  r = api.get({ accion: 'sugerir', cancion: 'Algo', artista: '' });
  es(r.ok === false && r.error === 'faltan', 'sin artista no se anota');
  r = api.get({ accion: 'sugerir', cancion: 'Robot', artista: 'Bot', web: 'http://spam' });
  es(r.ok === true && pestañas.Canciones.datos.length === 2, 'el campo trampa contesta "ok" y no anota nada');
  r = api.get({ accion: 'sugerir', cancion: '=HYPERLINK("x")', artista: 'Fórmula' });
  es(pestañas.Canciones.datos[2][2].startsWith("'="), 'una canción que empieza con "=" no se vuelve fórmula');

  es(api.get({ accion: 'canciones' }).error === 'clave', 'listar las canciones pide la clave');
  r = api.get({ clave: 'la-clave', accion: 'canciones' });
  es(r.ok && r.canciones.length === 2 && r.resumen.total === 2 && r.resumen.pendientes === 2,
     'con la clave se listan, todas pendientes');
  const id = r.canciones[0].id;
  es(api.get({ clave: 'la-clave', accion: 'cancionEstado', id, valor: 'aprobada' }).ok &&
     api.get({ clave: 'la-clave', accion: 'canciones' }).resumen.aprobadas === 1, 'aprobar una canción cambia su estado');
  es(api.get({ clave: 'la-clave', accion: 'cancionEstado', id, valor: 'cualquiera' }).error === 'valor', 'un estado inventado se rechaza');
  es(api.get({ clave: 'la-clave', accion: 'cancionEstado', id: 'nadie', valor: 'aprobada' }).error === 'no_existe', 'una canción que no existe se avisa');
  /* los temas de la confirmación ("Canción") también entran, una sola vez */
  api.post({ Nombre: 'Marta Gómez', Confirma: 'Sí', 'Canción': 'Cupido - Tini' });
  api.post({ Nombre: 'Juan López', Confirma: 'No', 'Canción': 'cupido  tini!' });
  api.post({ Nombre: 'Sin Tema', Confirma: 'Sí' });
  let lst = api.get({ clave: 'la-clave', accion: 'canciones' });
  const deConf = lst.canciones.filter(c => c.cancion === 'Cupido - Tini');
  es(deConf.length === 1 && deConf[0].quien === 'Marta' && deConf[0].estado === 'pendiente' && lst.canciones.length === 3,
     'el tema escrito en la confirmación aparece como pendiente, con quien lo mandó, y sin repetirse');
  lst = api.get({ clave: 'la-clave', accion: 'canciones' });
  es(lst.canciones.length === 3, 'listar de nuevo no la vuelve a copiar');
  api.get({ clave: 'la-clave', accion: 'cancionEstado', id: deConf[0].id, valor: 'rechazada' });
  es(api.get({ clave: 'la-clave', accion: 'canciones' }).canciones.length === 3, 'si se rechaza, tampoco vuelve');
  es(api.get({ clave: 'la-clave' }).invitados.length === 4, 'y las respuestas de asistencia no se tocaron');
  /* y la lectura de siempre sigue idéntica */
  const todo = api.get({ clave: 'la-clave' });
  es(todo.invitados.length === 4 && todo.version === 3, 'la lista de asistencia sigue saliendo igual');
}

console.log('\n─── los topes contra el abuso y el borrado desde el panel ───');
{
  const a = cargar(); const clave = a.preparar();
  const pest = {};
  const libro = { getSheets: () => [a.hoja], getSheetByName: n => pest[n] || null,
                  insertSheet: n => (pest[n] = hojaFalsa([], n)) };
  a.caja.SpreadsheetApp.getActiveSpreadsheet = () => libro;
  const col = (n) => a.hoja.datos[0].indexOf(n);
  const ultima = () => a.hoja.datos[a.hoja.datos.length - 1];
  const celda = n => ultima()[col(n)];

  a.post({ Nombre: 'Ana Test', Confirma: 'Sí', 'Cuántos': '5' });
  es(celda('Revisar') === '', 'hasta 10 lugares pasa sin marca');
  a.post({ Nombre: 'Beto Test', Confirma: 'Sí', 'Cuántos': '12' });
  es(/12 lugares/.test(celda('Revisar')), 'entre 11 y 30 pasa pero queda marcada en "Revisar"');
  a.post({ Nombre: 'Cami Test', Confirma: 'Sí', 'Cuántos': '100' });
  es(celda('Cuántos') === '30' && /Pidió 100/.test(celda('Revisar')), 'más de 30 se recorta a 30 y se marca');
  a.post({ Nombre: 'Dani Test', Confirma: 'No', 'Cuántos': '100' });
  es(celda('Revisar') === '', 'el que no viene no se marca por los lugares');
  a.post({ Nombre: 'Eli Test', Confirma: 'Sí', 'Cuántos': '2', Revisar: 'nada' });
  es(celda('Revisar') === '', 'el invitado no puede escribir la columna "Revisar"');

  const id = a.get({ clave, accion: 'familia', nombre: 'Flia Test', lugares: '3' }).id;
  a.post({ Nombre: 'Fede Test', Confirma: 'Sí', 'Cuántos': '5', Familia: id });
  es(/Tiene 3 lugares y confirmó 5/.test(celda('Revisar')), 'si la familia tiene 3 lugares y confirma 5, se marca');

  const antes = a.hoja.datos.length;
  es(a.get({ accion: 'borrarRespuesta', nombre: 'Ana Test' }).error === 'sin_clave_configurada' || a.get({ accion: 'borrarRespuesta', nombre: 'Ana Test' }).error === 'clave', 'borrar sin la clave no se puede');
  es(a.hoja.datos.length === antes, '…y no se borró nada');
  es(a.get({ clave, accion: 'revisada', nombre: 'Beto Test' }).ok === true, '"Está bien" limpia la marca');
  const beto = a.hoja.datos.find(f => f[col('Nombre')] === 'Beto Test');
  es(beto[col('Revisar')] === '', '…en la fila de esa persona');
  es(a.get({ clave, accion: 'borrarRespuesta', nombre: 'Cami Test' }).ok === true, 'con la clave se borra una respuesta');
  es(!a.hoja.datos.some(f => f[col('Nombre')] === 'Cami Test') && a.hoja.datos.length === antes - 1, '…y sale de la planilla, sin tocar a las demás');
  es(a.get({ clave, accion: 'borrarRespuesta', nombre: 'No Existe' }).ok === true, 'borrar a alguien que ya no está no rompe');

  const b = cargar(); b.preparar();
  let ultimo;
  for (let i = 0; i < 45; i++) ultimo = b.post({ Nombre: 'Gente ' + i, Confirma: 'Sí' });
  es(ultimo.error === 'ritmo', 'más de 40 confirmaciones en un minuto se frenan');
  es(b.hoja.datos.length - 1 === 40, '…y solo se guardaron 40');
  const c = cargar(); c.preparar();
  const campos = { Nombre: 'Hostil', Confirma: 'Sí' };
  for (let i = 0; i < 200; i++) campos['campo' + i] = 'x';
  c.post(campos);
  es(c.hoja.datos[0].length <= 90, 'un formulario con 200 campos no infla las columnas');
}

console.log(fallas.length ? `\n${fallas.length} FALLAS` : '\n✓ Sin fallas');
process.exit(fallas.length ? 1 : 0);
