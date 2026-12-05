# Uso: python3 trazar.py <carpeta de fuentes> <salida.json>
# Pasa a trazos los textos del logo de La Mansión del Rey (Bodoni Moda y Jost).
import json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
F=sys.argv[1].rstrip('/')+'/'
def inst(p,loc):
    f=TTFont(p); return instantiateVariableFont(f,loc)
fonts={'bod':inst(F+'bodoni.woff2',{'opsz':28,'wght':600}),
       'bodi':inst(F+'bodoni-i.woff2',{'opsz':28,'wght':500}),
       'jost':inst(F+'jost.woff2',{'wght':500})}
def run(font,text,track=0):
    gs=font.getGlyphSet(); cmap=font.getBestCmap(); hm=font['hmtx']; upm=font['head'].unitsPerEm
    x=0; parts=[]; bx=[1e9,1e9,-1e9,-1e9]
    for ch in text:
        g=cmap[ord(ch)]; pen=SVGPathPen(gs); gs[g].draw(TransformPen(pen,(1,0,0,-1,x,0)))
        if pen.getCommands(): parts.append(pen.getCommands())
        bp=BoundsPen(gs); gs[g].draw(bp)
        if bp.bounds:
            a,b,c,d=bp.bounds; bx=[min(bx[0],a+x),min(bx[1],-d),max(bx[2],c+x),max(bx[3],-b)]
        x+=hm[g][0]+track*upm
    return {'d':' '.join(parts),'upm':upm,'box':bx}
T={'LA MANSIÓN':('bod',.06),'MANSIÓN':('bod',.06),'LA':('bod',.06),'del Rey':('bodi',0),
   'MR':('bod',0),'SALÓN DE FIESTAS':('jost',.28),'ROSARIO':('jost',.28)}
out={k:run(fonts[f],k,t) for k,(f,t) in T.items()}
json.dump(out,open(sys.argv[2],'w'))
for k,v in out.items(): print(k,[round(n) for n in v['box']],v['upm'])
