# Música original del reel (sin derechos de terceros): python3 reel-musica.py salida.wav
import sys, wave, math, random, array
R=44100; D=22.0; b=array.array('f',[0.0])*int(R*D); random.seed(28)
def put(t,dur,f,v):
    i0=int(t*R)
    for i in range(int(dur*R)):
        if i0+i>=len(b): break
        b[i0+i]+=v*f(i/R)
nota=lambda m:440*2**((m-69)/12)
def pluck(m,d=8): 
    f=nota(m); return lambda x:(math.sin(6.283*f*x)+.35*math.sin(12.566*f*x))*math.exp(-d*x)*min(1,x*300)
bombo=lambda x:math.sin(6.283*(50*x+4*(1-math.exp(-25*x))))*math.exp(-9*x)
palma=lambda x:random.uniform(-1,1)*math.exp(-28*x)
hat=lambda x:random.uniform(-1,1)*math.exp(-90*x)
acordes=[(48,[64,67,72]),(43,[62,67,71]),(45,[64,69,72]),(41,[65,69,72])]
for n in range(int(D*2)):          # 120 bpm
    t=n*.5; bajo,ac=acordes[(n//4)%4]
    if t>=D-2: break
    put(t,.4,bombo,.55)
    if n%2: put(t,.2,palma,.16)
    put(t+.25,.08,hat,.09)
    put(t,.45,pluck(bajo,5),.2); put(t+.25,.2,pluck(bajo+12,12),.1)
    for j,m in enumerate(ac): put(t+.25,.3,pluck(m,10),.055)
    for j in range(2): put(t+j*.25,.3,pluck(ac[(n+j)%3]+12,11),.07)
for t in (2.5,5,8,10.5,13.5,17):   # golpe de transición y campanita
    put(t-.3,.3,lambda x:random.uniform(-1,1)*(x/.3)**3,.12)
    put(t,.7,pluck(84,6),.1); put(t+.08,.7,pluck(88,6),.08)
for t in (2.95,5.45,8.35,9.05,10.95,13.95):  # "pop" de cada mensaje
    put(t,.12,lambda x:math.sin(6.283*(400*x+3000*x*x))*math.exp(-30*x),.3)
for m in (48,60,64,67,72,76): put(D-2,2,pluck(m,2.2),.11)
pico=max(map(abs,b)); w=wave.open(sys.argv[1],'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R)
w.writeframes(array.array('h',[int(x/pico*29000) for x in b]).tobytes())
