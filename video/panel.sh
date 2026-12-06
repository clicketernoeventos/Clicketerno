#!/usr/bin/env bash
# El video que explica el PANEL DE LA FIESTA: qué trae y cómo se usa.
# Vertical 1080x1920, 30 s, con música, con la marca nueva.
#
#     bash video/panel.sh      -> video/panel-de-la-fiesta.mp4 y panel-whatsapp.mp4
#
# Graba de nuevo el panel cada vez (la plantilla con los datos inventados
# de /panelmodelo), a propósito: guardado, el día que el panel cambie el
# video seguiría mostrando la versión vieja y nadie se enteraría.
set -euo pipefail
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null && export FFMPEG="${FFMPEG:-$(command -v ffmpeg)}"
if [ -z "${FFMPEG:-}" ]; then
  python3 -c 'import imageio_ffmpeg' 2>/dev/null || pip install --quiet imageio-ffmpeg
  export FFMPEG="$(python3 -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')"
fi
[ -z "${NODE_PATH:-}" ] && export NODE_PATH="$(npm root -g)"
python3 bajar_fuentes_marca.py

PUERTO=8095
(cd .. && python3 pruebas/servidor.py "$PUERTO" >/dev/null 2>&1) &
SERVIDOR=$!
trap 'kill $SERVIDOR 2>/dev/null || true' EXIT
sleep 2
echo "  grabando el panel..."
BASE="http://127.0.0.1:$PUERTO" node capturar-panel.js
# la misma música del estado de WhatsApp: 96 BPM, doce compases = 30 s
python3 musica-estado.py img-panel/musica.wav
FUENTES=fuentes-marca.css python3 montar.py escena-panel.js
node render.js "$PWD/panel-de-la-fiesta.mp4" "$PWD/img-panel/musica.wav"
# WhatsApp recomprime lo pesado y lo arruina: se entrega liviano
"$FFMPEG" -loglevel error -y -i panel-de-la-fiesta.mp4 -c:v libx264 -preset slow -crf 23 \
  -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart panel-whatsapp.mp4
ls -lh panel-whatsapp.mp4
