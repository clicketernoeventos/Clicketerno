# El aviso de Instagram de las invitaciones (28/12/2026)

`bash video/ad/armar.sh` deja `video/aviso-invitaciones.mp4`: 1080x1920,
30 c/s, 23,5 s, con música y efectos. `armar.sh rapido` no vuelve a filmar.
No se publica ni va al repo (`*.mp4`); `video/` está en `.assetsignore`.

**El pedido:** *"un video súper dopaminico con efectos, transiciones, sfx…
que el principio sea la invitación… en los primeros 3 s tiene que captar al
cliente y que ya sepa que es el servicio… el estilo de Clicketerno y no
parecer hecho con IA."* Mandó la grabación de `pia18`.

| Archivo | Qué hace |
|---|---|
| `capturar.js` | filma `pia18` y el panel de verdad, en cámara lenta (el reloj de la página corre 12 veces más despacio) |
| `otras.js` | la portada de las siete invitaciones de MUESTRA |
| `escena.html/js` | la animación: trece tomas, función del cuadro `f` |
| `sonido.py` | la música y los efectos, con los mismos cuadros |
| `render.js` | pinta y une; `--ver <carpeta> 0,16,40-60:4` saca cuadros sueltos |

**La grilla:** 112,5 BPM a 30 c/s = 16 cuadros por negra. Si se mueve un
tiempo en `escena.js`, se mueve en `sonido.py`.

**Lo que no se toca sin pensarlo:**

- **La invitación sale con datos cambiados** (fecha, alias, sin CVU) y con
  la planilla apuntando a una de mentira: un aviso lo ve cualquiera, y es la
  fiesta de verdad de una menor hasta el 10/02/2027.
- **La canción de Pia no va**: es de un artista e Instagram silencia o baja
  un aviso con música ajena. Todo lo que suena es libre (Sonic Pi, CC0;
  FluidR3, MIT) o está calculado.
- **En "Cada una, distinta" van solo muestras** (nombres inventados). El
  permiso de las familias es para la galería, no para publicidad.
- **El precio y las 24 horas salen de `index.html`.** Si cambian ahí, el
  aviso queda viejo: rehacerlo.
- Lo importante cae entre y=190 y y=1500: abajo Instagram pone su texto y
  el botón.
