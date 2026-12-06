---
name: marca
description: La identidad de Click Eterno (manual de marca del 05/12/2026) — logo con punto-sello, colores, letras, voz y recursos. Usala SIEMPRE que se haga algo con la cara de Click Eterno: placas para redes (posteos, historias, ads), lo que se toque en la web pública, WhatsApp Business (foto, catálogo, estados, mensajes), presupuestos, flyers, carteles de mesa, la pantalla del muro, mails, ropa o stickers. No es para la cara de la tarjeta de un cliente (esa es de su fiesta; ahí solo va la firma chica del pie): para eso, /tarjeta o /savethedate.
---

# La marca de Click Eterno

El manual completo está en `marca/index.html` (no se publica en la web; el
dueño lo ve en su página privada de Claude, slug
`68e7595d-99e9-4703-95d2-f1557b2c9569`). Esta skill tiene lo que hace falta
para no tener que leerlo entero. Las reglas de `CLAUDE.md` siguen valiendo:
no inventar datos, informe corto y sin explicar el cómo, todo termina
publicado o entregado.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Logos en SVG y PNG transparente (2000 px; íconos 512) | `marca/logos/` |
| Colores, letras y clases listas (`.gordo`, `.sticker`, `.btn`, `.aro`) | `marca/tokens.css` |
| Plantilla de placa (post, historia, cuadrada, og) | `marca/placas/plantilla.html` |
| Versiones simplificadas (monograma CE●, sello redondo, punto solo, patrón) | `marca/logos/` (`monograma-*`, `sello-*`, `punto-sello`, `patron-*`) |
| La mascota (el sobre en poses) | `marca/mascota/sobre-<pose>.svg/.png`; stickers de WhatsApp en `marca/stickers/` |
| Rearmar simplificadas, mascota y stickers | `node marca/herramientas/armar-complementos.js` y `stickers.js` (ver abajo) |
| Sacar el PNG de una placa | `node marca/herramientas/placa.js <html> <formato>` |
| Rearmar los logos (pasar letras a trazos) | `marca/herramientas/` (`trazar.py`, `armar-logos.js`, `png.js`) |
| En la web (se sirven, porque `marca/` no se publica): `logo-azul.svg`, `logo-blanco.svg`, `horizontal-azul.svg`, `horizontal-blanco.svg`, `isotipo.svg`, `favicon.svg` y los íconos de las apps | `iconos/` |
| La imagen al compartir la web (`og.jpg`) y las de anuncios | `marca/placas/2026-12-05-og-web.html` y `2026-12-05-ads.html` (`node marca/herramientas/ads.js`) · el instructivo del tablero: `bash flyer/armar.sh` |
| El manual en PDF (una página por sección) | `node marca/herramientas/pdf.js http://localhost:8099/marca/ <carpeta>` y unir las páginas con `pypdf` |
| Lo que todavía tiene la marca vieja | "Pendiente" de `PROYECTO.md` |

## El logo

- **Apilado** (principal): CLICK con el **punto-sello** (centro ámbar, aro
  del color de la letra) sobre ETERNO, los dos del mismo ancho, en
  Bricolage Grotesque 800 al 78% de ancho, pasado a trazos.
  `logo-azul` (de todos los días), `logo-blanco` (sobre azul o tinta),
  `logo-tinta`, `logo-una-tinta` (sello de goma, bordado: punto hueco),
  `logo-sobre-azul` (con fondo), `logo-con-bajada` (con "Un click, *para
  toda la vida.*").
- **Horizontal** `horizontal-azul` / `horizontal-blanco`: "CLICK● ETERNO" en
  una línea, para pies de placa, menús, firmas.
- **El sobre**: `icono-app` (sobre azul, para perfiles y apps),
  `isotipo` (sin fondo), `favicon` (sin cara, para menos de 48 px).
- **Cartel** `logo-cartel`: CLICK en cartel celeste y ETERNO en ámbar,
  girados. Solo redes, stickers, ropa. Nunca en presupuestos ni facturas.
- **Submarcas** `sub-invitaciones`, `sub-muro`, `sub-rollo`: INVITACIONES
  *digitales*, MURO *en vivo*, ROLLO *eterno*. No llevan logo propio.
- **Aire**: nada a menos de un punto-sello de distancia. **Mínimo**:
  apilado 90 px / 22 mm; horizontal 140 px / 35 mm; abajo de eso, el sobre.
- **Nunca**: estirarlo, girar el apilado, letras celestes o ámbar sobre
  blanco, sombras o degradés, sobre fotos cargadas (se pone una banda
  lisa), escribir "Click Eterno" con otra letra y llamarlo logo, ni volver
  al logo dorado sobre negro (`marca/logos/logo-viejo.webp` es solo el
  ejemplo de lo que no).

- **Simplificadas** (van donde ya se sabe quién habla; en la primera
  aparición de una pieza va el logo entero): `monograma-azul` /
  `monograma-fondo-azul` / `monograma-tinta` (CE con el punto-sello),
  `sello-azul` / `sello-celeste` (la frase "CLICK ETERNO ✦ UN CLICK, PARA
  TODA LA VIDA" en círculo con el sobre adentro: stickers, cierre de
  video, marca de agua suave), `punto-sello` (viñeta, separador; nunca
  solo como firma), `patron-blanco` / `patron-celeste` (baldosa que se
  repite sin cortes; texto encima solo sobre una banda lisa).

## La mascota: el sobre

El sobre de la web con piernas, brazos de alambre y cara. Poses hechas:
`hola` (saludo, primer mensaje), `festejo` (algo salió, una confirmación,
un lanzamiento), `foto` (Rollo eterno, guiña), `envivo` (Muro en vivo,
muestra el celular), `enamorado` (bodas, gracias), `saludo-cartel`
(aviso de una o dos palabras; hoy dice HOLA!).

- Cuerpo blanco, sello ámbar, cachetes celestes, zapatos azules, trazo
  tinta parejo, manos redondas. Ojos de punto y boca de una línea; la
  emoción cambia ojos y boca (guiño, corazones, boca abierta). Sin nariz,
  dientes, pelo ni ropa. Siempre parado en sus dos piernas, con sombrita.
- Un accesorio por vez y de la fiesta (cámara, celular, cartel, papelitos).
- No habla con globitos: el texto va en la placa, no en su boca.
- **Pose nueva**: se agrega en la función `mascota()` de
  `marca/herramientas/armar-complementos.js` (misma geometría: cuerpo
  `x34 y136 132×96`, sello en `100,190`), se corre
  `node marca/herramientas/armar-complementos.js marca/herramientas/glifos.json marca/herramientas/glifos-sueltos.json marca/logos marca/mascota`,
  después `node marca/herramientas/png.js marca/mascota` y
  `node marca/herramientas/stickers.js marca/mascota marca/stickers` (sale
  PNG de 512; se pasa a WebP con Pillow, calidad 90, menos de 100 KB).
  Un cartel con otra palabra: cambiar `'HOLA!'` (letras de
  `glifos-sueltos.json`).
- En una placa se usa la imagen de `marca/mascota/` como `<img>`; con un
  aro o confeti alrededor, nunca encima de la cara.

## Color

Proporción en cada pieza: **50% blanco, 30% azul, 15% celeste, 5% ámbar**.

| Nombre | HEX | Para qué |
|---|---|---|
| Azul | `#1F4A8A` | el que manda: bloques, botones, logo |
| Tinta | `#0C1A33` | leer: textos y contornos |
| Celeste | `#A8C8EA` | solo relleno (aros, stickers, cintas) |
| Ámbar | `#F7EFC6` | el brillo: centro del sello, un sticker |
| Gris | `#4A5B78` | texto secundario |
| Papel | `#F5F8FC` | fondo de apoyo |

Letra sobre fondo: tinta o azul sobre blanco; blanco o ámbar sobre azul;
tinta sobre celeste o ámbar. **Celeste y ámbar nunca son letra sobre
blanco** (1,7 y 1,2 a 1). Un color nuevo se mide antes de usarlo.

## Letras

- **Bricolage Grotesque** 800, `font-stretch:78%`, MAYÚSCULA, interlineado
  .88: títulos (clase `.gordo`).
- **Instrument Serif cursiva**: una o dos palabras adentro del título
  (`.gordo em`), en azul; sobre azul, celeste o ámbar. Nunca la frase
  entera, nunca en mayúscula.
- **Hanken Grotesk** 400 texto, 500 botones, 700 stickers y destacados.
- El `<link>` de Google Fonts está en el encabezado de `tokens.css`: el
  peso que se usa es el que se pide. En la web pública, la CSP ya los deja.

## Recursos (de a dos o tres por pieza)

Stickers girados entre −7° y 7° (hasta cinco palabras) · la pastilla con
bola (botón) · aros gruesos cortados por el borde · la cinta cruzada
(azul −5°, celeste 4°, estrellitas ✦) · el tendedero de lucecitas · los
sobres personajes (trazo tinta, cachetes celestes, sello ámbar; los de la
entrada de `index.html`) · íconos de trazo dibujados a mano, uno solo
relleno de color. Ni emojis como íconos ni librerías.

## La voz

De vos, corta, con acción. Como un WhatsApp bien escrito.

- Sí: "Tus 15, imposibles de ignorar" · "Quiero la mía ↗" · "Escribinos" ·
  "Ver una abrirse".
- No: "Invitaciones premium para eventos inolvidables" · "Solicitar
  información" · "Contáctenos".
- Canchera, no infantil; clara antes que linda.
- Precios y promesas salen de la web (`index.html`, sección Precios), nunca
  se inventan. Tampoco testimonios ni cantidades de clientes.
- WhatsApp: **341 250-6451**. Web: **clicketerno.com.ar**. Un link nunca va
  pelado (va con su frase).
- El texto de una publicación de redes puede salir con la skill de copy
  para redes; la cara la pone esta.

## Placas para redes

1. Copiar `marca/placas/plantilla.html` a
   `marca/placas/AAAA-MM-DD-<tema>.html` y cambiarle el texto, el sticker
   y el fondo (blanco, o `background:var(--azul)` con logo blanco y
   `class="sobre-azul"` en el body, para que la cursiva vaya celeste).
2. Con el servidor de pruebas andando (`python3 pruebas/servidor.py 8099`),
   sacar cada formato que haga falta:
   `node marca/herramientas/placa.js marca/placas/<archivo>.html post`
   (`post` 1080×1350 · `historia` 1080×1920 · `cuadrada` 1080×1080 ·
   `og` 1200×630). El PNG queda al lado del HTML. Si dice "se sale del
   borde", se achica el título.
3. Mirar el PNG una vez y mandárselo al dueño como archivo. En la
   historia, nada importante en los 220 px de arriba ni en los 260 de abajo.
4. Varias placas de una serie: alternar fondos (blanco, azul, celeste,
   ámbar) cuidando que la mitad sean blancas.

## Web pública, WhatsApp Business y lo demás

- **Web** (`index.html`, `invitaciones.html`, 404, empezar, legales, y el
  logo del muro y el rollo, que siguen en fondo tinta): ya está en esta marca; lo nuevo usa sus variables (son las mismas de
  `tokens.css`) y vale `PROYECTO.md` para probar y publicar.
- **WhatsApp Business**: foto de perfil `icono-app.png`; catálogo con las
  submarcas; estados con el formato `historia`. La foto la cambia el dueño
  desde el celular: se le manda el archivo.
- **Impresos** (tarjeta personal, cartel de mesa A6, hoja de presupuesto,
  credencial, remera, bolsa): los modelos están dibujados en el manual
  (secciones Aplicaciones y Complementarias). Para imprenta, SVG; los
  colores para imprenta son aproximados: pedir prueba.
- **Tarjetas de clientes**: la marca va solo como "Invitación de Click
  Eterno" chiquito al pie, en la letra y el color de esa tarjeta. Nunca el
  logo ni el azul.

## Si cambia algo de la marca

Se cambia en los tres lados a la vez: `marca/index.html` (y se vuelve a
publicar su página con ese slug: ahí la imagen del ejemplo del logo viejo
va como `logos/logo-viejo.webp`), `marca/tokens.css` y esta skill. Un logo
nuevo se rearma con las herramientas, no a mano.
