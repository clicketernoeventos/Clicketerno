#!/usr/bin/env bash
# El aviso de Instagram de las invitaciones: video/aviso-invitaciones.mp4
# (1080x1920, 33 s, con música y efectos). Ver video/ad/LEEME.md.
#     bash video/ad/armar.sh          todo (filma, pinta, suena y une)
#     bash video/ad/armar.sh rapido   sin volver a filmar la invitación
set -euo pipefail
cd "$(dirname "$0")"; AD="$PWD"; [ -z "${NODE_PATH:-}" ] && export NODE_PATH="$(npm root -g)"
(cd .. && python3 bajar_fuentes_marca.py)
python3 -c 'import scipy' 2>/dev/null || pip install -q scipy
command -v fluidsynth >/dev/null || { apt-get update -qq; apt-get install -y -qq fluidsynth >/dev/null; }
MU="${MUESTRAS:-$AD/img/muestras}"
if [ ! -f "$MU/hecho" ]; then      # sonidos libres: Sonic Pi (CC0) y FluidR3 (MIT), del repositorio de Ubuntu
  mkdir -p "$MU"; (cd "$MU"; apt-get download sonic-pi-samples fluid-soundfont-gm; for d in *.deb; do dpkg -x "$d" .; done; rm -f *.deb; touch hecho)
fi
if [ "${1:-}" != rapido ]; then
  (cd ../.. && exec python3 pruebas/servidor.py 8094 >/dev/null 2>&1) & SV=$!; trap 'kill $SV 2>/dev/null || true' EXIT; sleep 2; export BASE=http://127.0.0.1:8094
  node otras.js; node capturar.js entrada p-luz p-sophia15 p-malena15 & node capturar.js cine rollo confirmar panel p-chiara15 & node capturar.js ocho fecha mapa trivia dress musica regalo p-gonzalo50 p-rebecca15 & wait %2 %3 %4
fi
node clips.js
python3 sonido.py "$MU/usr/share/sonic-pi/samples" "$MU/usr/share/sounds/sf2/FluidR3_GM.sf2" "$AD/img/audio.wav"
node render.js
ffmpeg -v error -y -f concat -safe 0 -i img/partes/l.txt -i img/audio.wav -map 0:v -map 1:a  -c:v libx264 -preset slow -crf 18 -maxrate 12M -bufsize 18M -profile:v high -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -g 30 -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest ../aviso-invitaciones.mp4
ls -lh ../aviso-invitaciones.mp4
# la portada del reel: el cuadro de "Invitaciones digitales", sin barrido
node render.js --ver img/portada 122 && cp img/portada/0122.jpg ../aviso-portada.jpg
