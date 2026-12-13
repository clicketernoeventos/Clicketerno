"""Pega fuentes, tiempos y escena de Captain en escena.html (lo abre render.js)."""
import json
css = open('fuentes-marca.css').read()
ev = json.load(open('captain-tiempos.json'))
js = 'window.__EV=' + json.dumps(ev, ensure_ascii=False) + ';\n' + open('escena-captain.js').read()
open('escena.html', 'w', encoding='utf-8').write(
    '<!doctype html><meta charset="utf-8"><title>Captain Experience</title>\n'
    '<style>' + css + '\nhtml,body{margin:0;background:#1F4A8A} #lienzo{display:block}</style>\n'
    '<canvas id="lienzo"></canvas>\n<script>' + js + '</script>')
print('  montada escena-captain.js')
