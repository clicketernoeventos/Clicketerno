#!/usr/bin/env bash
# El COMERCIAL DEL ROLLO ETERNO: la cámara descartable, en digital.
# Vertical 1080x1920, 30 s, con música, con la marca nueva.
#
#     bash video/rollo-comercial.sh   -> video/rollo-comercial.mp4 y rollo-whatsapp.mp4
#
# Graba de nuevo la demostración (/rollo?demo=1) cada vez, a propósito:
# guardada, el día que el rollo cambie el video seguiría mostrando la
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

PUERTO=8094
(cd .. && python3 pruebas/servidor.py "$PUERTO" >/dev/null 2>&1) &
SERVIDOR=$!
trap 'kill $SERVIDOR 2>/dev/null || true' EXIT
sleep 2
echo "  grabando la demostración del rollo..."
BASE="http://127.0.0.1:$PUERTO" node capturar-rollo.js
# la misma música del estado y del panel: 96 BPM, doce compases = 30 s
mkdir -p img-rollo
python3 musica-estado.py img-rollo/musica.wav
FUENTES=fuentes-marca.css python3 montar.py escena-rollo-comercial.js
node render.js "$PWD/rollo-comercial.mp4" "$PWD/img-rollo/musica.wav"
# WhatsApp recomprime lo pesado y lo arruina: se entrega liviano
"$FFMPEG" -loglevel error -y -i rollo-comercial.mp4 -c:v libx264 -preset slow -crf 23 \
  -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart rollo-whatsapp.mp4
ls -lh rollo-comercial.mp4 rollo-whatsapp.mp4
