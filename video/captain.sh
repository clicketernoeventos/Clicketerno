#!/usr/bin/env bash
# El video de venta de CAPTAIN EXPERIENCE (el capitán de mesa).
# Vertical 1080x1920, 48 s, con música y efectos, con la marca nueva.
#
#     bash video/captain.sh   -> video/captain-experience.mp4 y captain-whatsapp.mp4
#
# Graba de nuevo la muestra (#/muestra) cada vez, a propósito: guardada,
# el día que el juego cambie el video seguiría mostrando el viejo.
set -euo pipefail
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null && export FFMPEG="${FFMPEG:-$(command -v ffmpeg)}"
if [ -z "${FFMPEG:-}" ]; then
  python3 -c 'import imageio_ffmpeg' 2>/dev/null || pip install --quiet imageio-ffmpeg
  export FFMPEG="$(python3 -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')"
fi
[ -z "${NODE_PATH:-}" ] && export NODE_PATH="$(npm root -g)"
python3 bajar_fuentes_marca.py
PUERTO=8096
(cd .. && python3 pruebas/servidor.py "$PUERTO" >/dev/null 2>&1) &
SERVIDOR=$!
trap 'kill $SERVIDOR 2>/dev/null || true' EXIT
sleep 2
echo "  grabando la muestra de Captain..."
BASE="http://127.0.0.1:$PUERTO" node capturar-captain.js
python3 musica-captain.py img-captain/musica.wav
python3 montar-captain.py
node render.js "$PWD/captain-experience.mp4" "$PWD/img-captain/musica.wav"
# WhatsApp recomprime lo pesado y lo arruina: se entrega liviano
"$FFMPEG" -loglevel error -y -i captain-experience.mp4 -c:v libx264 -preset slow -crf 23 \
  -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart captain-whatsapp.mp4
ls -lh captain-experience.mp4 captain-whatsapp.mp4
