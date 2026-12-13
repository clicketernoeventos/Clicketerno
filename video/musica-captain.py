"""Música y efectos de sonido del video de venta de Captain Experience.
Sin samples ni licencias: todo sale de osciladores, ruido y envolventes.

120 BPM, negra 0,5 s, compás 2 s, 24 compases = 48 s exactos.
Los momentos que suenan (golpes de palabra, booms, subidas, cortes,
stickers, monedas, confeti, ruleta, ranking, cofre...) se leen de
captain-tiempos.json, el MISMO que lee la escena: lo que se ve y lo que
suena no se pueden desfasar.

Arco:
  c0-1    gancho: sin bombo, cada palabra pega; redoble que sube
  c2      BOOM: la revelación
  c2-5    bombo + bajo + acordes; el QR y el sobre
  c6-11   todo arriba con arpegio: la tanda de juegos
  c12     BOOM y fanfarria: llegás al #1
  c13-16  sin apps, animador, tipos de fiesta
  c17-18  tanda rápida con hi-hat en dieciseisavos
  c19     subida, golpes, y un silencio de una negra
  c20     BOOM: el cierre; vuelve todo, queda el acorde de Do

    python3 video/musica-captain.py video/img-captain/musica.wav
"""
import json
import os
import sys
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
EV = json.load(open(os.path.join(HERE, 'captain-tiempos.json')))
SR = 48000
BPM = EV['bpm']
NEGRA = 60.0 / BPM
COMPAS = NEGRA * 4
DUR = float(EV['dur'])
N = int(round(DUR * SR))
rng = np.random.default_rng(11)
t_all = np.arange(N) / SR

L = np.zeros(N)   # música (con sidechain)
R = np.zeros(N)
SL = np.zeros(N)  # efectos (sin sidechain)
SRr = np.zeros(N)
VL = np.zeros(N)  # envío a la reverb
VR = np.zeros(N)
KICK_T = []       # para el sidechain


def hz(m):
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


def poner(bus_l, bus_r, ini, sig, gain=1.0, pan=0.0, verb=0.0):
    i0 = int(round(ini * SR))
    if i0 >= N or i0 + len(sig) <= 0:
        return
    a = max(0, -i0)
    i0 = max(0, i0)
    fin = min(N, i0 + len(sig) - a)
    seg = sig[a:a + fin - i0]
    gl = gain * np.cos((pan + 1) * np.pi / 4)
    gr = gain * np.sin((pan + 1) * np.pi / 4)
    bus_l[i0:fin] += seg * gl
    bus_r[i0:fin] += seg * gr
    if verb:
        VL[i0:fin] += seg * gl * verb
        VR[i0:fin] += seg * gr * verb


def mus(ini, sig, gain=1.0, pan=0.0, verb=0.0):
    poner(L, R, ini, sig, gain, pan, verb)


def sfx(ini, sig, gain=1.0, pan=0.0, verb=0.0):
    poner(SL, SRr, ini, sig, gain, pan, verb)


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def ruido(dur):
    return rng.standard_normal(int(dur * SR))


def pasa_altos(x, k=1):
    for _ in range(k):
        x = np.diff(x, prepend=0.0)
    return x


def pasa_bajos(x, a):
    """un polo: a entre 0 y 1 (más chico = más oscuro)"""
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):  # n chico: ok
        acc += a * (x[i] - acc)
        y[i] = acc
    return y


def pb_rapido(x, ventana):
    """pasa-bajos barato por media móvil"""
    k = max(1, int(ventana))
    c = np.cumsum(np.insert(x, 0, 0.0))
    y = (c[k:] - c[:-k]) / k
    return np.concatenate([np.zeros(k - 1), y])


# ───────── instrumentos ─────────
def bombo(vol=1.0, grave=1.0):
    t = tt(.42)
    f = 46 + 120 * np.exp(-t * 30)
    fase = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(fase) * np.exp(-t * 8.5 / grave)
    s += .35 * np.random.default_rng(1).standard_normal(len(t)) * np.exp(-t * 400)
    return np.tanh(s * 1.9) * vol


def palmas(vol=1.0):
    t = tt(.3)
    r = pasa_altos(ruido(.3), 1)
    env = np.zeros_like(t)
    for d in (0, .011, .023):
        m = t >= d
        env[m] += np.exp(-(t[m] - d) * 120) * .8
    env += np.exp(-t * 18) * .35
    return pb_rapido(r, 2) * env * 1.6 * vol


def charles(abierto=False, vol=1.0):
    d = .3 if abierto else .07
    t = tt(d)
    r = pasa_altos(ruido(d), 2)
    return r * np.exp(-t * (14 if abierto else 70)) * .7 * vol


def pluck(midi, largo, vol=1.0, brillo=1.0):
    t = tt(largo + .25)
    f = hz(midi)
    s = np.zeros_like(t)
    for k, a in enumerate([1, .5, .28, .16, .1], start=1):
        s += a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (7 + 5 * k / brillo))
    return s * np.minimum(1, t / .003) * vol


def saw(midi, largo, vol=1.0, deton=.004, decay=3.0, armonicos=10):
    t = tt(largo + .3)
    s = np.zeros_like(t)
    for d in (-deton, 0, deton):
        f = hz(midi) * (1 + d)
        for k in range(1, armonicos + 1):
            s += (1.0 / k) * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (decay + k * .9))
    ataque = np.minimum(1, t / .004)
    soltar = np.where(t > largo, np.exp(-(t - largo) / .08), 1.0)
    return s * ataque * soltar * vol / 3


def bajo(midi, largo, vol=1.0):
    t = tt(largo + .1)
    f = hz(midi)
    s = np.sin(2 * np.pi * f * t) + .45 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 9) + .18 * np.sin(2 * np.pi * f * 3 * t) * np.exp(-t * 14)
    return np.tanh(s * 1.4) * np.minimum(1, t / .004) * np.where(t > largo, np.exp(-(t - largo) / .03), 1.0) * vol


def campana(midi, largo, vol=1.0):
    t = tt(largo)
    f = hz(midi)
    s = np.zeros_like(t)
    for k, a, d in [(1, 1, 2.8), (2.76, .5, 4.5), (5.4, .25, 7.0), (8.9, .12, 10)]:
        s += a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d)
    return s * np.minimum(1, t / .002) * vol


# ───────── efectos ─────────
def fx_boom(t0):
    t = tt(2.2)
    f = 36 + 90 * np.exp(-t * 7)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.9)
    cr = pasa_altos(ruido(2.2), 1)
    crash = pb_rapido(cr, 1) * np.exp(-t * 2.6) * .55
    thud = bombo(1.2, 1.6)
    sfx(t0, np.tanh(sub * 1.6) * .95, 1.0, 0, .05)
    sfx(t0, crash, .5, 0, .3)
    sfx(t0, np.pad(thud, (0, len(t) - len(thud))), .9)


def fx_slam(t0, i=0):
    sfx(t0, bombo(.9, .6), 1.25)
    sfx(t0, palmas(1.0), .8, 0, .12)
    sfx(t0, pluck(45 + (i % 4) * 3, .18, .55), .55)


def fx_riser(a, b):
    d = b - a
    t = tt(d)
    u = t / d
    r = pasa_altos(ruido(d), 1)
    s = r * (u ** 2.2) * .55
    f = 180 * (2 ** (u * 4.2))
    s += np.sin(2 * np.pi * np.cumsum(f) / SR) * (u ** 1.6) * .22
    sfx(a, s, .8, 0, .15)
    # el redoble: golpes cada vez más seguidos
    x = a
    paso = NEGRA / 2
    k = 0
    while x < b - .02:
        sfx(x, palmas(.8), .35 + .5 * ((x - a) / d), 0, .1)
        x += paso * (1 if (x - a) < d * .5 else .5 if (x - a) < d * .8 else .25)
        k += 1


def fx_swish(t0):
    d = .38
    t = tt(d)
    u = t / d
    r = ruido(d)
    alto = r - pb_rapido(r, 14)
    out = alto * (.4 + .6 * np.sin(np.pi * u)) * np.sin(np.pi * np.clip(u, 0, 1)) ** 1.4
    sfx(t0 - .12, out * .9, .55, rng.uniform(-.4, .4), .1)


def fx_pop(t0, f0=520, vol=1.0):
    t = tt(.16)
    f = f0 * (1 + 1.2 * np.minimum(1, t / .05))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 26)
    s += .4 * np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * np.exp(-t * 40)
    sfx(t0, s * np.minimum(1, t / .002), .55 * vol, 0, .08)


def fx_moneda(t0, vol=1.0, tono=0):
    a = campana(79 + tono, .35, .5)
    b = campana(86 + tono, .5, .6)
    sfx(t0, a, .35 * vol, rng.uniform(-.5, .5), .08)
    sfx(t0 + .055, b, .45 * vol, rng.uniform(-.5, .5), .1)


def fx_ding(t0):
    sfx(t0, campana(84, 1.6, .8), .55, 0, .3)
    sfx(t0 + .1, campana(91, 1.4, .6), .4, .2, .3)


def fx_scan(t0, alto=False):
    f = 2200 if alto else 1500
    t = tt(.09)
    s = np.sign(np.sin(2 * np.pi * f * t)) * .25 + np.sin(2 * np.pi * f * 1.5 * t) * .15
    sfx(t0, s * np.exp(-t * 22) * np.minimum(1, t / .002), .7, 0, .05)


def fx_click(t0, vol=1.0):
    t = tt(.03)
    s = pasa_altos(ruido(.03), 1) * np.exp(-t * 180) + np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 220) * .8
    sfx(t0, s, .6 * vol, 0, .03)


def fx_confeti(t0):
    t = tt(.6)
    s = pasa_altos(ruido(.6), 2) * np.exp(-t * 7) * .8
    sfx(t0, s, .4, 0, .25)
    for k in range(7):
        fx_pop(t0 + .02 + k * .045 + rng.uniform(0, .02), rng.uniform(1100, 2200), .25)


def fx_crujido(t0):
    t = tt(.55)
    f = 80 + 40 * np.sin(2 * np.pi * 7 * t) + 40 * t
    s = np.sign(np.sin(np.cumsum(2 * np.pi * f) / SR))
    s = pb_rapido(s * (1 + ruido(.55) * .4), 14) * np.sin(np.pi * t / .55) ** .7
    sfx(t0, s, .55, 0, .06)


def fx_brillos(t0):
    notas = [84, 88, 91, 95, 96, 100, 103, 107]
    for i, n in enumerate(notas):
        sfx(t0 + i * .055, campana(n, .8, .6), .38, (i / 7 - .5) * .8, .35)
    t = tt(.4)
    sfx(t0, pasa_altos(ruido(.4), 2) * np.exp(-t * 9) * .5, .4, 0, .3)


def fx_fanfarria(t0, acorde=(60, 64, 67, 72)):
    for n in acorde:
        sfx(t0, saw(n, .9, .9, .006, 2.2, 14), .55, 0, .3)
        sfx(t0, saw(n - 12, .9, .9, .005, 2.2, 14), .35, 0, .3)
    for i, n in enumerate([72, 76, 79, 84, 88, 91]):
        sfx(t0 + .02 + i * .07, campana(n, 1.0, .7), .35, (i / 5 - .5) * .8, .4)


# ───────── música ─────────
ACORDES = [(57, 60, 64), (53, 57, 60), (55, 60, 64), (55, 59, 62)]  # Am F C G
RAICES = [45, 41, 48, 43]


def tiene(t):
    """qué instrumentos suenan en el segundo t"""
    d = {'bombo': False, 'bajo': False, 'acordes': False, 'arpa': False, 'hat': 0, 'palma': False}
    if t < 4:
        return d
    if t >= 46:
        return d
    if 38 <= t < 39.5:
        d.update(bombo=True, bajo=True, hat=1, palma=False)
        return d
    if 39.5 <= t < 40:  # el silencio antes del drop
        return d
    d.update(bombo=True, bajo=True, hat=1)
    if t >= 6:
        d['palma'] = True
    if t >= 4.0 and t < 6:
        d['acordes'] = True
    if t >= 6:
        d['acordes'] = True
        d['arpa'] = True
    if 26 <= t < 30:
        d['arpa'] = False
    if t >= 30:
        d['palma'] = True
    if 34 <= t < 38:
        d['hat'] = 2
    return d


# sidechain: el bombo agacha todo lo demás
duck = np.ones(N)
bombos = []
paso = NEGRA
x = 0.0
while x < DUR - .01:
    if tiene(x)['bombo']:
        bombos.append(x)
    x += paso
for b in bombos + [4.0, 24.0, 40.0]:
    i0 = int(b * SR)
    n = min(int(.26 * SR), N - i0)
    if n > 0:
        duck[i0:i0 + n] = np.minimum(duck[i0:i0 + n], 1 - .62 * np.exp(-(np.arange(n) / SR) / .085))

# bombos, palmas, charles
for b in bombos:
    sfx(b, bombo(1.0), .85)
x = 0.0
while x < DUR - .01:
    d = tiene(x)
    pos = round(x / NEGRA)
    if d['palma'] and pos % 2 == 1:
        sfx(x, palmas(1.0), .5, 0, .12)
    if d['hat']:
        sub = 4 if d['hat'] == 2 else 2
        for k in range(sub):
            xs = x + k * NEGRA / sub
            fuera = (k % 2 == 1) if sub == 2 else True
            if sub == 2 and k == 1:
                sfx(xs, charles(True, .8), .3, .3)
            elif sub == 4:
                sfx(xs, charles(False, 1.0 if k % 2 == 0 else .7), .28, (-.3 if k % 2 else .3))
    x += NEGRA

# bajo, acordes, arpegio
x = 0.0
while x < DUR - .01:
    d = tiene(x)
    bar = int(x // COMPAS)
    ac = ACORDES[bar % 4]
    raiz = RAICES[bar % 4]
    pos8 = int(round((x % COMPAS) / (NEGRA / 2)))
    if d['bajo']:
        arriba = pos8 % 2 == 1
        nota = raiz + (12 if arriba and pos8 in (3, 7) else 0)
        if not (arriba and pos8 in (1, 5)):
            mus(x, bajo(nota, .2), .55 if not arriba else .38)
    if d['acordes'] and pos8 in (0, 3, 6):
        for n in ac:
            mus(x, saw(n + 12, .32, .8, .005, 5.0, 9), .26, (n - 60) / 20, .25)
    if d['arpa']:
        orden = [0, 1, 2, 1, 2, 1, 0, 1][pos8]
        n = ac[orden] + 24
        mus(x, pluck(n, .16, .9), .24, (-.6 if pos8 % 2 else .6), .45)
    x += NEGRA / 2

# el pad del cierre: Do mayor que queda sonando
for n in (48, 55, 60, 64, 67, 72):
    mus(46.0, saw(n, 1.6, .9, .006, .9, 8), .32, (n - 60) / 24, .55)
mus(46.0, campana(84, 2.0, .7), .35, .3, .5)
mus(46.25, campana(88, 1.8, .6), .30, -.3, .5)
mus(46.5, campana(91, 1.6, .6), .30, .2, .5)
mus(46.75, campana(96, 1.5, .6), .28, -.2, .5)

# ───────── efectos desde el JSON ─────────
for i, t0 in enumerate(EV['slam']):
    fx_slam(t0, i)
for t0 in EV['boom']:
    fx_boom(t0)
for a, b in EV['riser']:
    fx_riser(a, b)
for t0 in EV['swish']:
    fx_swish(t0)
for t0 in EV['flip']:
    fx_click(t0, 1.3)
for i, o in enumerate(EV['stickers']):
    fx_pop(o['t'], 480 + (i % 5) * 70)
for k, (t0, n, _, _) in enumerate(EV['coin']):
    for i in range(n):
        fx_moneda(t0 + i * .05, 1.0 - .02 * i, (i % 4) * 2)
for t0, _, _, _ in EV['confetti']:
    fx_confeti(t0)
for t0 in EV['ding']:
    fx_ding(t0)
for t0 in EV['scan']:
    fx_scan(t0, t0 > 7.3)
fx_brillos(7.58)
tk = EV['ticks']
for i in range(tk['n']):
    tt_ = tk['t0'] + (tk['t1'] - tk['t0']) * (1 - (1 - i / tk['n']) ** 2)
    fx_click(tt_, 1.0 - .4 * i / tk['n'])
rk = EV['rank']
for i in range(rk['from'] - rk['to'] + 1):
    fx_pop(rk['t0'] + i * rk['dt'], 420 * 2 ** (i / 6.0), .8)
fx_crujido(EV['chest'][0])
fx_brillos(EV['chest'][1])
for t0 in EV['fanfare']:
    fx_fanfarria(t0)
# el logo cierra con una campanita
sfx(44.5, campana(91, 1.6, .7), .4, 0, .4)

# ───────── mezcla ─────────
def reverb(x, largo=1.5, caida=.42, semilla=5):
    r = np.random.default_rng(semilla)
    n = int(largo * SR)
    t = np.arange(n) / SR
    ir = r.standard_normal(n) * np.exp(-t / caida)
    ir = pb_rapido(ir, 3)
    ir[0] = 0
    nfft = 1 << int(np.ceil(np.log2(len(x) + n)))
    return np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:len(x)] * .02


rl = reverb(VL, 1.6, .45, 5)
rr_ = reverb(VR, 1.6, .45, 9)
izq = L * duck + SL + rl
der = R * duck + SRr + rr_
# la música baja un poco durante las subidas para que se oiga el redoble
pico = max(np.abs(izq).max(), np.abs(der).max())
izq = np.tanh(izq / pico * 1.5) / np.tanh(1.5)
der = np.tanh(der / pico * 1.5) / np.tanh(1.5)
fade = np.minimum(1, (DUR - t_all) / .6)
izq *= fade
der *= fade
pico = max(np.abs(izq).max(), np.abs(der).max())
izq *= .89 / pico
der *= .89 / pico

salida = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'img-captain', 'musica.wav')
os.makedirs(os.path.dirname(salida), exist_ok=True)
datos = np.stack([izq, der], axis=1)
pcm = (np.clip(datos, -1, 1) * 32767).astype('<i2')
with wave.open(salida, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f'  música: {DUR:.0f} s -> {salida}')
