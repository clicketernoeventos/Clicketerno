#!/usr/bin/env bash
# El COMERCIAL DEL MURO EN VIVO: las fotos de los invitados, en la pantalla.
# Vertical 1080x1920, 30 s, con música, con la marca nueva.
#
#     bash video/muro-comercial.sh   -> video/muro-comercial.mp4 y muro-whatsapp.mp4
#
# Graba de nuevo la demostración (/muro?demo=1) cada vez, a propósito:
# guardada, el día que el muro cambie el video seguiría mostrando la
# versión vieja y nadie se enteraría. Las fotos son las de demo/.
set -euo pipefail
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null && export FFMPEG="${FFMPEG:-$(command -v ffmpeg)}"
if [ -z "${FFMPEG:-}" ]; then
  python3 -c 'import imageio_ffmpeg' 2>/dev/null || pip install --quiet imageio-ffmpeg
  export FFMPEG="$(python3 -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')"
fi
[ -z "${NODE_PATH:-}" ] && export NODE_PATH="$(npm root -g)"
python3 bajar_fuentes_marca.py

PUERTO=8093
(cd .. && python3 pruebas/servidor.py "$PUERTO" >/dev/null 2>&1) &
SERVIDOR=$!
trap 'kill $SERVIDOR 2>/dev/null || true' EXIT
sleep 2
echo "  grabando la demostración del muro..."
BASE="http://127.0.0.1:$PUERTO" node capturar-muro-demo.js
# la misma música del estado y del panel: 96 BPM, doce compases = 30 s
mkdir -p img-muro-demo
python3 musica-estado.py img-muro-demo/musica.wav
FUENTES=fuentes-marca.css python3 montar.py escena-muro-comercial.js
node render.js "$PWD/muro-comercial.mp4" "$PWD/img-muro-demo/musica.wav"
# WhatsApp recomprime lo pesado y lo arruina: se entrega liviano
"$FFMPEG" -loglevel error -y -i muro-comercial.mp4 -c:v libx264 -preset slow -crf 23 \
  -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart muro-whatsapp.mp4
ls -lh muro-comercial.mp4 muro-whatsapp.mp4
