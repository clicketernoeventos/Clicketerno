"""Baja las letras de la marca nueva (Bricolage Grotesque con su eje de
   ancho, Hanken Grotesk e Instrument Serif) y las deja incrustadas en
   fuentes-marca.css. El navegador del video no llega a Google Fonts
   (el proxy), curl si. Si falta una cara, corta: un video con la letra
   de reemplazo no avisa, sale mal y listo."""
import re, subprocess, base64, os, sys

UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/120.0 Safari/537.36')
URL = ('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@'
       '12..96,75..100,500;12..96,75..100,800&family=Hanken+Grotesk:wght@400;500;700'
       '&family=Instrument+Serif:ital@0;1&display=swap')
SALIDA = 'fuentes-marca.css'
if os.path.exists(SALIDA) and os.path.getsize(SALIDA) > 50_000:
    print('  fuentes de la marca: ya estaban'); sys.exit(0)
css = subprocess.run(['curl', '-sf', '--max-time', '30', '-A', UA, URL],
                     capture_output=True, text=True).stdout
caras, fams = [], set()
for bloque in re.findall(r'@font-face\s*\{(.*?)\}', css, re.S):
    rango = re.search(r'unicode-range: ([^;]+);', bloque)
    if rango and 'U+0000-00FF' not in rango.group(1):
        continue
    fam = re.search(r"font-family: '([^']+)'", bloque).group(1)
    sty = re.search(r'font-style: (\w+)', bloque).group(1)
    wgt = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
    st = re.search(r'font-stretch: ([^;]+);', bloque)
    url = re.search(r'url\((https[^)]+)\)', bloque).group(1)
    datos = subprocess.run(['curl', '-sf', '--max-time', '30', url], capture_output=True).stdout
    if len(datos) < 2000:
        sys.exit(f'no bajo {fam} {sty} {wgt}')
    fams.add(fam)
    caras.append("@font-face{font-family:'%s';font-style:%s;font-weight:%s;%s"
                 "font-display:block;src:url(data:font/woff2;base64,%s) format('woff2')}"
                 % (fam, sty, wgt, ('font-stretch:%s;' % st.group(1)) if st else '',
                    base64.b64encode(datos).decode()))
if len(fams) < 3:
    sys.exit(f'faltan familias: {sorted(fams)}')
open(SALIDA, 'w').write('\n'.join(caras))
print(f'  fuentes de la marca: {len(caras)} caras ({", ".join(sorted(fams))})')
