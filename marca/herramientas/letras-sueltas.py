# Saca cada letra de Bricolage (800, ancho 78) como path suelto con su avance: glifos-sueltos.json
import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f=instantiateVariableFont(TTFont('f/1.woff2'),{'opsz':96,'wdth':78,'wght':800})
gs=f.getGlyphSet(); cm=f.getBestCmap(); hm=f['hmtx']; out={}
for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZ,.!¡ÁÉÍÓÚ":
    g=cm.get(ord(ch))
    if not g: continue
    pen=SVGPathPen(gs); gs[g].draw(TransformPen(pen,(1,0,0,-1,0,0)))
    out[ch]={'d':pen.getCommands(),'w':hm[g][0]}
out[' ']={'d':'','w':hm[cm[32]][0]}
json.dump(out,open('glifos-sueltos.json','w')); print(len(out))
