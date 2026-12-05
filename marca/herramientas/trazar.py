# Uso: trazar.py  -> escribe glifos.json con paths SVG (unidades de fuente, y hacia abajo)
import json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
F='f/'
def inst(path, loc):
    f=TTFont(path)
    if 'fvar' in f: f=instantiateVariableFont(f, loc)
    return f
fonts={
 'bric': inst(F+'1.woff2', {'opsz':96,'wdth':78,'wght':800}),
 'inst_i': inst(F+'4.woff2', {}),
}
def run(font, text, track=0):
    gs=font.getGlyphSet(); cmap=font.getBestCmap(); hmtx=font['hmtx']
    upm=font['head'].unitsPerEm; x=0; parts=[]
    for ch in text:
        g=cmap[ord(ch)]; pen=SVGPathPen(gs)
        gs[g].draw(TransformPen(pen,(1,0,0,-1,x,0)))
        d=pen.getCommands()
        if d: parts.append(d)
        x+=hmtx[g][0]+track*upm
    return {'d':' '.join(parts),'w':x-track*upm,'upm':upm,
            'asc':font['OS/2'].sCapHeight}
out={}
for k,(f,t,tr) in {'CLICK':('bric','CLICK',-.01),'ETERNO':('bric','ETERNO',-.01),
  'CLICK ETERNO':('bric','CLICK ETERNO',-.01),'INVITACIONES':('bric','INVITACIONES',-.01),
  'MURO':('bric','MURO',-.01),'ROLLO':('bric','ROLLO',-.01),'CE':('bric','CE',-.01),
  'digitales':('inst_i','digitales',0),'en vivo':('inst_i','en vivo',0),'eterno':('inst_i','eterno',0)}.items():
    out[k]=run(fonts[f],t,tr)
json.dump(out,open('glifos.json','w'))
for k,v in out.items(): print(k, round(v['w']), v['upm'], v['asc'])
from fontTools.pens.boundsPen import BoundsPen
def bounds(font,text,track=-.01):
    gs=font.getGlyphSet(); cmap=font.getBestCmap(); hmtx=font['hmtx']; x=0; res=[]
    for ch in text:
        g=cmap[ord(ch)]; bp=BoundsPen(gs); gs[g].draw(bp); b=bp.bounds
        res.append((ch,x,b)); x+=hmtx[g][0]+track*1000
    return res
for t in ['CLICK','ETERNO']:
    for r in bounds(fonts['bric'],t): print(t,r)
for t in ['digitales','en vivo','eterno']:
    print(t, bounds(fonts['inst_i'],t,0)[0], bounds(fonts['inst_i'],t,0)[-1])
# O suelta
gs=fonts['bric'].getGlyphSet(); cm=fonts['bric'].getBestCmap()
pen=SVGPathPen(gs); gs[cm[ord('O')]].draw(TransformPen(pen,(1,0,0,-1,0,0)))
out['O']={'d':pen.getCommands()}
out['ETERN']=run(fonts['bric'],'ETERN',-.01)
json.dump(out,open('glifos.json','w'))
fonts['hank']=inst(F+'3.woff2',{'wght':500})
out['tag1']=run(fonts['hank'],'Un click, ',0)
out['tag2']=run(fonts['inst_i'],'para toda la vida.',0)
out['firma1']=run(fonts['hank'],'Invitaciones digitales y experiencias para eventos',0)
json.dump(out,open('glifos.json','w'))
print('hank x', fonts['hank']['OS/2'].sxHeight, fonts['hank']['OS/2'].sCapHeight, fonts['inst_i']['OS/2'].sxHeight)
