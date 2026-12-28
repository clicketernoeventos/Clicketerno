# El aviso de Instagram de las invitaciones (28/12/2026)

`bash video/ad/armar.sh` deja `video/aviso-invitaciones.mp4`: 1080x1920,
30 c/s, 33 s, con música y efectos. `armar.sh rapido` no vuelve a filmar.
No se publica ni va al repo (`*.mp4`); `video/` está en `.assetsignore`.

**El pedido:** *"un video súper dopaminico con efectos, transiciones, sfx…
que el principio sea la invitación… en los primeros 3 s tiene que captar al
cliente y que ya sepa que es el servicio… el estilo de Clicketerno y no
parecer hecho con IA."* Mandó la grabación de `pia18`.

**Segunda vuelta (28/12/2026):** *"El enfoque está buenísimo"*, con tres
cambios: **sin el precio**, portadas *"más imponentes que hicimos"* y más
tiempo en cada detalle. Pasó de 23,5 a 33 s: cada detalle dura 1,6 s (antes
la ráfaga daba 0,5) y tiene un segundo momento, un cartel que dice para qué
sirve. Las portadas van filmadas en movimiento, no en foto. Los carteles van
arriba del celular: abajo tapaban la respuesta, los botones o el alias.

| Archivo | Qué hace |
|---|---|
| `capturar.js` | filma `pia18` y el panel de verdad, en cámara lenta (el reloj de la página corre 12 veces más despacio) |
| `otras.js` | la portada de las invitaciones de MUESTRA (van en la pared del final de "Cada una, distinta") |
| `escena.html/js` | la animación: trece tomas, función del cuadro `f` |
| `sonido.py` | la música y los efectos, con los mismos cuadros |
| `render.js` | pinta y une; `--ver <carpeta> 0,16,40-60:4` saca cuadros sueltos |

**La grilla:** 112,5 BPM a 30 c/s = 16 cuadros por negra. Si se mueve un
tiempo en `escena.js`, se mueve en `sonido.py`.

**Lo que no se toca sin pensarlo:**

- **La invitación sale con datos cambiados** (fecha, salón, dirección, alias, sin CVU) y con
  la planilla apuntando a una de mentira: un aviso lo ve cualquiera, y es la
  fiesta de verdad de una menor hasta el 10/02/2027.
- **La canción de Pia no va**: es de un artista e Instagram silencia o baja
  un aviso con música ajena. Todo lo que suena es libre (Sonic Pi, CC0;
  FluidR3, MIT) o está calculado.
- **Las portadas de clientes van disfrazadas** (`disfraz()` en
  `capturar.js`): luz, sophia15, chiara15, malena15, gonzalo50 y rebecca15
  con OTRO nombre, otra fecha y otro salón, y solo diseños sin la cara de
  nadie. El permiso de las familias es para la galería, no para publicidad;
  así no hace falta. Una portada con foto (ambar15, almendra15, facuymaxi)
  necesita el sí de esa familia para este uso.
- **El precio no va** (lo sacó el dueño). Las 24 horas salen de
  `index.html`: si cambian ahí, rehacer el aviso.
- Lo importante cae entre y=190 y y=1500: abajo Instagram pone su texto y
  el botón.
