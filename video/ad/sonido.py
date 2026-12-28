"""La música y los efectos del aviso, a mano y sin nada de nadie:
   · golpes y ruiditos: las muestras de Sonic Pi, que son CC0 (dominio
     público), del paquete de Ubuntu `sonic-pi-samples`;
   · bronces, marimba, guitarra y güiro: el banco FluidR3 (licencia MIT);
   · los soplos, los subidones y el obturador: calculados acá.
   Por eso se puede PAUTAR: Instagram baja o silencia un aviso con una
   canción conocida, y la de la tarjeta de Pia no se puede usar.

   112,5 BPM: 16 cuadros por negra. Los números son los de escena.js.
       python3 sonido.py <carpeta de muestras> <FluidR3.sf2> <salida.wav>"""
import sys, os, subprocess, struct, tempfile
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
MU, SF, OUT = sys.argv[1:4]
R = 48000; FR = R/30; TOT = 704; LAR = int(TOT*FR)
rng = np.random.default_rng(20261228)
def fr(f): return int(round(f*FR))
def lee(n, vel=1.0):
    raw = subprocess.run(['ffmpeg','-v','error','-i',f'{MU}/{n}.flac','-f','f32le','-ac','2','-ar',str(R),'-'],capture_output=True).stdout
    x = np.frombuffer(raw,np.float32).reshape(-1,2).astype(np.float64)
    if vel!=1.0:
        i = np.arange(0,len(x)-1,vel); x = np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in (0,1)],1)
    m = np.abs(x).max(); return x/m if m else x
_c = {}
def M(n, vel=1.0):
    k=(n,round(vel,4)); 
    if k not in _c: _c[k]=lee(n,vel)
    return _c[k]
def fil(x,t,f,o=2): return sosfilt(butter(o,np.array(f)/(R/2),t,output='sos'),x,axis=0)
def pon(b,x,f,g=1.0,pan=0.0):
    i=fr(f); 
    if x.ndim==1: x=np.stack([x,x],1)
    if i<0: x=x[-i:]; i=0
    n=min(len(x),len(b)-i)
    if n>0: b[i:i+n]+=x[:n]*g*np.array([min(1,1-pan),min(1,1+pan)])
def cola(x,seg,fin=.004):
    n=int(seg*R); x=x[:n].copy(); k=int(fin*R*10); k=min(k,len(x)); x[-k:]*=np.linspace(1,0,k)[:,None] if x.ndim==2 else np.linspace(1,0,k); return x
def ruido(n): return rng.standard_normal((n,2))
def barrido(x,f0,f1,q=.55,tipo='band'):
    """ruido con el filtro que se mueve: por tramos cortos, con cruce"""
    n=len(x); T=512; out=np.zeros_like(x); v=np.hanning(2*T)[:,None]
    for i in range(0,n-2*T,T):
        k=i/n; c=f0*(f1/f0)**k; lo,hi=max(30,c*(1-q)),min(22000,c*(1+q)); X=np.fft.rfft(x[i:i+2*T]*v,axis=0); w=np.fft.rfftfreq(2*T,1/R)
        m=np.exp(-.5*((np.log(np.maximum(w,1))-np.log(c))/q)**2) if tipo=='band' else 1/(1+(w/c)**6)
        out[i:i+2*T]+=np.fft.irfft(X*m[:,None],2*T,axis=0)
    return out/ (np.abs(out).max()+1e-9)
def soplo(b,pico,g=.5,sube=7,baja=7,f0=350,f1=2600,f2=500,pan=(0,0)):
    """el pasar rápido de algo: crece, pega en `pico` y se va"""
    a,c=fr(sube),fr(baja); x=np.concatenate([barrido(ruido(a+1024),f0,f1)[:a],barrido(ruido(c+1024),f1,f2)[:c]]); e=np.concatenate([np.linspace(0,1,a)**2.4,np.linspace(1,0,c)**1.9]); x*=e[:,None]
    p=np.linspace(pan[0],pan[1],len(x)); x[:,0]*=np.minimum(1,1-p); x[:,1]*=np.minimum(1,1+p); pon(b,x,pico-sube,g)
def sube(b,f0,f1,g=.4,a=300,z=9000):
    n=fr(f1-f0); x=barrido(ruido(n+1024),a,z,.4)[:n]; t=np.arange(n)/n; s=np.sin(2*np.pi*np.cumsum(110*(8**t))/R)*.35+np.sign(np.sin(2*np.pi*np.cumsum(220*(4**t))/R))*.06
    pon(b,(x+s[:,None])*(t**2.6)[:,None],f0,g)
def bum(b,f,g=1.0,largo=.9,f0=150,f1=38):
    n=int(largo*R); t=np.arange(n)/R; h=f1+(f0-f1)*np.exp(-t*26); x=np.tanh(np.sin(2*np.pi*np.cumsum(h)/R)*2.2)*np.exp(-t*3.6/largo*.9); x[:int(.002*R)]*=np.linspace(0,1,int(.002*R)); pon(b,x,f,g*.8)
    c=fil(ruido(int(.05*R)),'low',5000)*np.exp(-np.arange(int(.05*R))/R*70)[:,None]; pon(b,c,f,g*.16)
def tono(b,f,hz,seg=.25,g=.3,arm=((1,1),(2.0,.35),(3.01,.14)),pan=0,caida=5):
    t=np.arange(int(seg*R))/R; x=sum(v*np.sin(2*np.pi*hz*k*t) for k,v in arm)*np.exp(-t*caida/seg); x[:96]*=np.linspace(0,1,96); pon(b,x,f,g,pan)
def clic(b,f,g=.4,agudo=1.0):
    n=int(.012*R); x=fil(ruido(n),'band',[2200*agudo,7500])*np.exp(-np.arange(n)/R*420)[:,None]; pon(b,x,f,g); tono(b,f,900*agudo,.02,g*.35)
def obturador(b,f,g=.5):
    for d,k in ((0,1),(1.7,.8)):
        n=int(.034*R); x=fil(ruido(n),'band',[1700,7800])*np.exp(-np.arange(n)/R*130)[:,None]; pon(b,x,f+d,g*k*.55); tono(b,f+d,210-40*d,.04,g*.5*k)
def pop(b,f,hz=520,g=.45,pan=0):
    n=int(.085*R); t=np.arange(n)/R; h=hz*(1+1.5*np.exp(-t*85)); x=np.sin(2*np.pi*np.cumsum(h)/R)*np.exp(-t*42); pon(b,x,f,g,pan); clic(b,f,g*.25)
def palmada(b,f,g=.5):
    for d in (0,.011,.021): 
        n=int((.018 if d<.02 else .13)*R); x=fil(ruido(n),'band',[900,5200])*np.exp(-np.arange(n)/R*(150 if d<.02 else 32))[:,None]; pon(b,x,f+d*30,g*.5)
def golpe(b,f,g=.6):
    """el cartel que cae: seco, con cuerpo"""
    bum(b,f,g*.7,.22,190,62); palmada(b,f,g*.75); pon(b,cola(M('perc_impact2',1.5),.25),f,g*.35)

# ─────────────────────────────── LA MÚSICA ───────────────────────────────
def midi(pistas):
    """[(canal, programa, [(cuadro, dura, nota, fuerza)])] → wav con FluidR3"""
    TPQ=480; tk=lambda f:int(round(f/16*TPQ)); ev=[(0,0,bytes([0xC0|c,p])) for c,p,_ in pistas if c!=9]
    for c,p,ns in pistas:
        for f,d,n,v in ns: ev.append((tk(f),2,bytes([0x90|c,n,int(max(1,min(127,v)))]))); ev.append((tk(f+d),1,bytes([0x80|c,n,0])))
    ev.sort(key=lambda e:(e[0],e[1])); tr=b'\x00\xff\x51\x03'+int(60e6/112.5).to_bytes(3,'big'); u=0
    def vl(n):
        o=[n&127]; n>>=7
        while n: o.append(n&127|128); n>>=7
        return bytes(reversed(o))
    for t,_,e in ev: tr+=vl(t-u)+e; u=t
    tr+=b'\x00\xff\x2f\x00'; d=tempfile.mkdtemp(); open(d+'/a.mid','wb').write(b'MThd'+struct.pack('>IHHH',6,0,1,TPQ)+b'MTrk'+struct.pack('>I',len(tr))+tr)
    subprocess.run(['fluidsynth','-ni','-q','-g','.7','-r',str(R),'-R','0','-C','0','-F',d+'/a.wav',SF,d+'/a.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',d+'/a.wav','-f','f32le','-ac','2','-ar',str(R),'-'],capture_output=True).stdout,np.float32).reshape(-1,2).astype(float)
    o=np.zeros((LAR,2)); n=min(LAR,len(x)); o[:n]=x[:n]; return o
# acordes por media vuelta (32 cuadros): Lam Fa Do Sol
AC=[(45,[57,60,64],[69,72,76,74,72,76]),(41,[57,60,65],[69,72,77,76,72,69]),(48,[55,60,64],[67,72,76,74,72,67]),(43,[55,59,62],[71,74,79,77,74,71])]
def ac(f): return AC[(f//32)%4]
# qué suena en cada tramo: [desde, hasta, batería, bajo, bronces, marimba, guitarra]
TR=[(0,64,.8,0,0,.5,.0),(64,128,1,1,1,.7,.8),(128,160,0,0,0,0,0),(160,224,1,1,.55,1,1),(224,256,.0,.5,0,.8,0),(256,320,1,1,1,1,1),(320,384,1,1,.75,.6,1),(384,448,.7,.8,0,1,.8),(448,544,1,1,1,.8,1),(544,576,0,0,0,0,0),(592,688,1,1,1,1,1)]
kick=[];br=[];ma=[];gu=[];pe=[];ba=[];sn=[];ha=[]
PASOS=[0,12,24]                                             # el 3-3-2 en cuadros, dentro de 32
for a,z,d,b,B,m,g in TR:
    for f in range(a,z,4):
        h=f%32; s=h//4; raiz,ch,mel=ac(f); fill = f>=z-8 and z in (128,320,384,544)
        if d:
            if f%16==0 and not fill: kick.append((f,1.0*d))
            if s in (3,6): sn.append((f,(1 if s==3 else .85)*d))
            if fill: sn.append((f,.7*d)); sn.append((f+2,.55*d))
            if s%2==0 or d==1: ha.append((f,(.55 if s%4==2 else .28)*d))
            if d==1:
                pe.append((f,3,73 if s%4 else 74,88 if s%4==0 else 62))                      # güiro
                if s in (2,5,7): pe.append((f,3,62 if s==5 else 63,70))                       # congas
                if f%64 in (28,60): pe.append((f,3,65,96)); pe.append((f+2,2,66,86))          # timbal
        if b and s in (0,3,6): ba.append((f,11 if s<6 else 7,raiz-12+(12 if s==6 and f%64>32 else 0),b))
        if B and s in (0,3,6,8,11,14):
            pass
        if g and s in (1,2,5,7):
            for n in ch: gu.append((f,3,n+12,(74 if s in (2,5) else 58)*g))
    for f0 in range(a,z,32):
        _,ch,mel=ac(f0)
        if B:
            for i,p in enumerate((0,6,12,16,22,28) if f0%64 else (0,6,12,20,24,28)):
                q=f0+round(p/4)*4
                if q<z: br.append((q,5 if i<5 else 4,mel[i],(112 if i in(0,2) else 98)*B))
            for n in ch: br.append((f0,5,n,92*B)); br.append((f0+12,4,n,84*B))
        if m:
            for i in range(8): 
                n=(ch+[ch[0]+12])[[0,2,1,3,2,1,3,2][i]]+12
                if f0+i*4<z: ma.append((f0+i*4,4,n,(92 if i%3==0 else 66)*m))
# golpes de todos juntos en los cortes en seco
for f,ch in ((0,[45,57,64,69,76]),(16,[41,53,60,65,77]),(32,[43,55,62,67,79]),(128,[45,57,64,69]),(136,[48,55,64,72]),(144,[43,55,62,71,79]),(256,[45,57,64,69,76,81]),(544,[41,57,65,72]),(548,[41,57,65,77]),(560,[43,55,62,71]),(568,[43,59,67,74,79]),(592,[45,57,64,69,76,81]),(688,[45,57,64,69,76,81])):
    for n in ch: br.append((f,7 if f<688 else 12,n,116))
for f in range(480,528,8):
    for n in ac(f)[1]: br.append((f,4,n+(12 if (f//8)%2 else 0),104))
if __name__=='__main__':
    bronce=midi([(0,61,br),(1,62,[(f,d,n,v*.62) for f,d,n,v in br]),(2,56,[(f,d,n,v*.55) for f,d,n,v in br if n>66])])
    marim=midi([(0,12,ma),(1,45,[(f,d,n,v*.7) for f,d,n,v in ma])]); guit=midi([(0,25,gu),(1,28,[(f,d,n,v*.8) for f,d,n,v in gu])]); perc=midi([(9,0,pe)])
    K=np.zeros((LAR,2)); D=np.zeros((LAR,2)); B_=np.zeros((LAR,2)); FX=np.zeros((LAR,2)); GR=np.zeros((LAR,2))
    for f,g in kick: pon(K,cola(M('bd_haus'),.28),f,.95*g); pon(K,cola(M('bd_fat'),.2),f,.35*g)
    for f,g in sn: pon(D,cola(M('sn_dolf',1.06),.2),f,.42*g); pon(D,cola(M('elec_hi_snare',1.1),.13),f,.16*g); palmada(D,f,.34*g)
    for f,g in ha: pon(D,cola(M('drum_cymbal_closed',1.25),.06),f,.2*g,pan=.18 if (f//4)%2 else -.18)
    for f in (64,160,256,320,448,592): pon(D,cola(M('drum_splash_hard'),1.3),f,.26)
    for f,d,n,g in ba:                                                                        # el bajo: seno gordo con un dedo de sierra
        N_=fr(d)+int(.03*R); t=np.arange(N_)/R; hz=440*2**((n-69)/12); h=hz*(1+.5*np.exp(-t*60)); ph=2*np.pi*np.cumsum(h)/R; x=np.tanh(1.7*np.sin(ph)+.75*np.sin(2*ph)+.5*np.sin(3*ph)+.3*np.sin(5*ph)); e=np.minimum(1,t/.004)*np.minimum(1,(N_/R-t)/.03)*np.exp(-t*1.3); pon(B_,x*e,f,.3*g)
    # ───────────── los efectos, uno por cada cosa que pasa en pantalla ─────────────
    e=FX; g=GR
    # 1 · la invitación
    obturador(e,0,.8); bum(g,0,.8,.7); pon(e,cola(M('perc_impact1'),.5),0,.35); golpe(e,8,.75); obturador(e,16,.7); bum(g,16,.95,.8); pon(e,cola(M('elec_cymbal'),.5),16,.16)
    soplo(e,33,.6,9,8,300,2400,400,(-.6,.5)); bum(g,32,.8,.6)
    for i,f in enumerate((32.5,35.5,38.5)): golpe(e,f,.34)                                    # SAVE · THE · DATE
    for i,f in enumerate((40,48,56)): pop(e,f,[440,554,740][i],.55,[-.3,.35,-.2][i])
    sube(e,40,63.5,.42)
    # 2 · qué es
    bum(g,64,1.2,1.3,170,33); pon(g,cola(M('bd_boom'),1.6),64,.4); soplo(e,66,.6,4,16,900,3000,260,(.6,-.6)); golpe(e,72,.6)
    for i in range(6): clic(e,74+i*1.6,.35,.8+i*.12); soplo(e,75+i*1.6,.1,2,3,1500,4200,1200,(0,(-1)**i*.7))
    for i,f in enumerate((88,96,104,112)): pop(e,f,[440,494,587,659][i],.52,[-.4,.35,-.35,.4][i])
    soplo(e,127,.42,14,2,250,3600,900)
    # 3 · y adentro lleva todo
    golpe(e,128,.8); bum(g,128,.7,.5); golpe(e,136,.8); bum(g,136,.7,.5); golpe(e,144,1); bum(g,144,1.1,.9); pon(e,cola(M('perc_impact1'),.6),144,.4); sube(e,145,159.6,.6,250,11000); soplo(e,159,.6,13,3,200,6000,900)
    # 4 · canción
    bum(g,160,1.05,.9); pon(e,cola(M('vinyl_scratch'),.45),160,.34); soplo(e,163,.45,4,9,700,2200,400,(.5,-.2)); golpe(e,168,.55)
    # 5 · fotos
    soplo(e,192,.7,6,9,400,3400,500,(-.9,.9)); golpe(e,192,.55); golpe(e,200,.55); rw=M('vinyl_rewind'); pon(e,cola(rw,1.0),193,.3)
    for f in (198,205,212,218): obturador(e,f,.95)
    # 6 · el contador: un clic por número, cada vez más agudo; silencio; y el estallido
    soplo(e,225,.45,4,9,500,1500,300)
    for i in range(17): h=440*2**(i/12*1.42); tono(e,225+i*1.72,h,.07,.17+.007*i,((1,1),(2,.5),(3,.25)),pan=(-1)**i*.3); clic(e,225+i*1.72,.2+.012*i)
    sube(e,228,253.5,.62,220,12000); bum(g,256,1.45,1.9,190,30); pon(g,cola(M('misc_cineboom'),2.2),256,.55); pon(e,cola(M('drum_cymbal_hard'),1.8),256,.3)
    for i in range(14): tono(e,257+i*1.3+rng.random(),1600+rng.random()*2600,.35,.035,((1,1),(2.76,.4)),pan=rng.uniform(-.8,.8))
    golpe(e,256,.7); soplo(e,286,.5,9,4,300,2800,500)
    # 7 · mapa: el pin cae silbando y clava
    soplo(e,290,.5,5,9,400,2000,300,(-.4,.3)); golpe(e,296,.5); n=fr(7); t=np.arange(n)/n; pon(e,np.sin(2*np.pi*np.cumsum(2300-1700*t)/R)*(t**1.2)*.8,297,.1); golpe(e,304,1); bum(g,304,.95,.6); [tono(e,304.5+i*2,hz,.5,.13) for i,hz in enumerate((880,1319))]; golpe(e,312.5,.22)
    # 8 · la ráfaga
    for i,f in enumerate((320,336,352,368)): soplo(e,f+1,.55,4,6,600,3600,600,((-1)**i*.9,-(-1)**i*.6)); golpe(e,f,.8); bum(g,f,.7,.4); golpe(e,f+3,.4)
    clic(e,343,.8); pop(e,343,380,.4); tono(e,345,1046.5,.16,.26); tono(e,348,1568,.45,.28)
    for i in range(9): clic(e,356+i*1.25+rng.random()*.3,.42,.7+rng.random()*.4)
    clic(e,375,.8); pop(e,375,380,.4); pon(e,cola(M('perc_till'),1.1),376.5,.95)
    # 9 · confirman
    soplo(e,385,.55,4,8,500,2600,400,(.9,-.2)); golpe(e,384,.55); golpe(e,392,.5)
    for i in range(8): clic(e,386+i*1.2+rng.random()*.3,.36,.7+rng.random()*.4)
    clic(e,400,.85); pop(e,400,420,.5); soplo(e,411,.2,4,4,800,1800,700); clic(e,415,.9); pop(e,415,520,.5)
    for i,hz in enumerate((659.3,784,880,1046.5)): f=417+i*8; tono(e,f,hz,.16,.27,pan=(-1)**i*.25); tono(e,f+2,hz*1.5,.4,.25,pan=(-1)**i*.25); golpe(e,f,.24)
    # 10 · el panel
    soplo(e,449,.6,6,9,400,2800,350); golpe(e,448,.7); bum(g,448,.9,.7); golpe(e,456,.5); pop(e,464,660,.55,.2); tono(e,465,1319,.5,.16)
    # 11 · cada una distinta: un obturador por invitación
    for i,f in enumerate(range(480,528,8)): obturador(e,f,1.5); soplo(e,f+.5,.5,3,4,900,3800,900,((-1)**i*.7,-(-1)**i*.7)); bum(g,f,.45,.2)
    soplo(e,530,.7,5,14,2600,1100,200); bum(g,528,1,.9); pon(e,cola(M('elec_cymbal'),.7),528,.14)
    # 12 · 24 horas · $20.000
    golpe(e,544,.9); bum(g,544,.8,.4); golpe(e,548,1); bum(g,548,1.1,.8); golpe(e,552,.5); [clic(e,553+i*2,.7,.55+.25*(i%2)) for i in range(3)]
    golpe(e,560,.9); bum(g,560,.8,.4); [clic(e,561+i*.8,.4,.8+i*.05) for i in range(9)]; pon(e,cola(M('perc_till'),1.0),567.5,1.0); bum(g,568,1,.6)
    # 13 · el cierre
    pop(e,576,300,.75); sube(e,577,591,.5,300,9000); soplo(e,587,.5,8,5,300,4000,900)
    bum(g,592,1.35,1.6,180,32); pon(g,cola(M('bd_boom'),1.8),592,.42); obturador(e,592,1.8); [tono(e,592.5+i*1.4,hz,.9,.085) for i,hz in enumerate((880,1319,1760,2637))]
    golpe(e,608,.7); golpe(e,616,.6); pop(e,624,494,.55); clic(e,640,1); pop(e,640,560,.6); tono(e,642,1319,.4,.14); pop(e,656,660,.5,-.3); pop(e,664,830,.5,.3)
    for i in range(4): pop(e,628+i*16,240,.16,.35)
    bum(g,688,1.1,.9); obturador(e,697,2.0)
    # ───────────── la mezcla ─────────────
    def sala(x,seg=.5,mez=.16):
        n=int(seg*R); ir=ruido(n)*np.exp(-np.arange(n)/R*9)[:,None]; ir=fil(ir,'band',[350,6500]); ir/=np.sqrt((ir**2).sum(0)); return x+mez*np.stack([fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in (0,1)],1)
    env=np.ones(LAR)                                                                          # el bombo agacha todo lo demás
    for f,_ in kick:
        i=fr(f); n=min(int(.2*R),LAR-i); env[i:i+n]=np.minimum(env[i:i+n],1-.55*np.exp(-np.arange(n)/R*17))
    hu=np.ones(LAR)                                                                           # y los golpes grandes hacen un hueco
    for f,s_ in ((256,.5),(592,.4),(64,.28)): i=fr(f); n=int(s_*R); hu[i:i+n]=np.minimum(hu[i:i+n],1-.5*np.exp(-np.arange(n)/R*8))
    for f0,f1 in ((253.6,256),(159.4,160)): hu[fr(f0):fr(f1)]*=.05                              # el silencio de antes
    nor=lambda x:x/(np.sqrt((x**2).mean())+1e-9)
    bronce=fil(nor(bronce),'high',180); marim=fil(nor(marim),'high',220); guit=fil(nor(guit),'high',260); perc=fil(nor(perc),'high',300)
    mus=sala(bronce*.125+marim*.075+guit*.055,.7,.2)*env[:,None]+perc*.042+B_*env[:,None]
    intro=np.ones(LAR); a,z=fr(0),fr(64); mx=mus+D*1.15
    lp=fil(mx[a:z],'low',2600); k=np.linspace(0,1,z-a)[:,None]**2; mx[a:z]=lp*(1-k)+mx[a:z]*k                      # la primera vuelta se abre de a poco
    a,z=fr(384),fr(416); lp=fil(mx[a:z],'low',1500); k=np.linspace(0,1,z-a)[:,None]**3; mx[a:z]=lp*(1-k)+mx[a:z]*k
    mez=(mx*.95+K*.6)*hu[:,None]+sala(FX,.45,.14)*1.3+GR*.5
    mez=fil(mez,'high',34); mez=mez+.45*fil(mez,'high',2600,1)-.2*fil(mez,'low',70,1); mez/=np.percentile(np.abs(mez),99.9)
    def lim(x,te=.86):                                                                         # limitador con anticipo
        p=np.abs(x).max(1); w=int(.004*R); q=np.lib.stride_tricks.sliding_window_view(np.pad(p,(w,w)),2*w+1).max(1); G=np.minimum(1,te/np.maximum(q,1e-9)); a=np.exp(-1/(.05*R)); o=np.empty_like(G); y=1.0
        for i,v in enumerate(G): y=v if v<y else a*y+(1-a)*v; o[i]=y
        o=np.convolve(np.pad(o,(w//2,w//2),'edge'),np.ones(w)/w,'valid')[:len(x)]; return x*o[:,None]
    mez=lim(np.tanh(mez*1.05)/np.tanh(1.05)*float(os.environ.get('EMPUJE','.8')))
    n=fr(4); mez[-n:]*=np.linspace(1,0,n)[:,None]**.6
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-c:a','pcm_s24le',OUT],input=mez.astype(np.float32).tobytes(),check=True)
    # a -13,5 LUFS con el pico a -1,5: es como Instagram lo deja sin tocarlo
    med=subprocess.run(['ffmpeg','-i',OUT,'-af','loudnorm=print_format=summary','-f','null','-'],capture_output=True,text=True).stderr
    li=float(med.split('Input Integrated:')[1].split()[0]); gan=-13.5-li; print(f'{li} LUFS -> {gan:+.1f} dB')
    subprocess.run(['ffmpeg','-v','error','-y','-i',OUT,'-af',f'volume={gan}dB','-c:a','pcm_s24le',OUT+'.wav'],check=True); os.replace(OUT+'.wav',OUT)
    if os.environ.get('PARTES'):
        for nm,x in (('musica',mx),('fx',FX),('graves',GR),('bombo',K)): subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-',OUT[:-4]+'-'+nm+'.wav'],input=x.astype(np.float32).tobytes())
    for i in range(0,TOT,64): x=mez[fr(i):fr(i+64)]; print(f'compás {i//64+1:2d}: {20*np.log10(np.sqrt((x**2).mean())+1e-9):6.1f} dB')
