import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { sonar, vibrar } from '../lib/fx'
import { Icon } from '../ui/Icon'

type Variante = 'sobre' | 'caja' | 'credencial' | 'tarjeta'
const DUR = 2300 // lo que dura la animación de apertura antes de pasar a la felicitación

/** La primera pantalla: expectativa. La variante la decide la plantilla visual; la lógica es la misma. */
export function Reveal({ variante, evento, onDone }: { variante: Variante; evento: string; onDone: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const quieto = useReducedMotion()
  const fin = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(fin.current), [])

  const abrir = () => {
    if (abierto) return
    setAbierto(true); vibrar([40, 60, 120]); sonar('ok')
    fin.current = window.setTimeout(onDone, quieto ? 350 : DUR)
  }
  const Escena = { sobre: Sobre, caja: Caja, credencial: Credencial, tarjeta: Tarjeta }[variante]

  return (
    <div className="fondo relative grid min-h-dvh place-items-center overflow-hidden px-6 py-10">
      <Destellos activo={abierto} />
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center text-center">
        <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: abierto ? 0 : 1, y: 0 }} transition={{ delay: .2, duration: .8 }}
          className="mb-6 text-[11px] font-semibold uppercase tracking-[.35em] text-muted">{evento}</motion.p>

        <Escena abierto={abierto} quieto={!!quieto} />

        <AnimatePresence>
          {!abierto && (
            <motion.div key="txt" className="mt-10 flex flex-col items-center" exit={{ opacity: 0, y: 20, filter: 'blur(6px)' }} transition={{ duration: .5 }}>
              <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .5, duration: .9 }}
                className="glow-text mb-8 text-[1.7rem] font-extrabold uppercase leading-tight">Tenemos una misión<br />para vos.</motion.h1>
              <motion.button onClick={abrir} className="btn btn-primary animate-none" initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 1, type: 'spring' }} whileTap={{ scale: .95 }}>
                Descubrir mi misión
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Partículas lentas de fondo + estallido de luz al abrir. */
function Destellos({ activo }: { activo: boolean }) {
  const puntos = useRef(Array.from({ length: 22 }, (_, i) => ({ x: (i * 47) % 100, y: (i * 31) % 100, s: 2 + (i % 4), d: 4 + (i % 5) }))).current
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {puntos.map((p, i) => (
        <motion.span key={i} className="absolute rounded-full bg-primary" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s }}
          animate={{ opacity: [0, .7, 0], y: [0, -24, -48] }} transition={{ duration: p.d, repeat: Infinity, delay: i * .3 }} />
      ))}
      <AnimatePresence>
        {activo && (
          <motion.div className="absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--primary) 55%, transparent), transparent)' }}
            initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0, 1], opacity: [0, 1, 0] }} transition={{ duration: 1.9, delay: .6, times: [0, .35, 1] }} />
        )}
      </AnimatePresence>
    </div>
  )
}

type P = { abierto: boolean; quieto: boolean }

function Sobre({ abierto, quieto }: P) {
  return (
    <div className="relative h-52 w-72" style={{ perspective: 900 }}>
      <motion.div className="absolute inset-0" animate={abierto ? { y: 140, opacity: 0, scale: .9 } : quieto ? {} : { y: [0, -8, 0] }}
        transition={abierto ? { delay: 1.5, duration: .7 } : { repeat: Infinity, duration: 4, ease: 'easeInOut' }}>
        {/* la carta que sube */}
        <motion.div className="absolute left-4 right-4 top-3 z-10 grid h-40 place-items-center rounded-lg bg-[#fbf3de] text-center shadow-xl"
          animate={abierto ? { y: -110, scale: 1.08 } : { y: 0 }} transition={{ delay: .7, duration: .9, type: 'spring', damping: 16 }}>
          <div>
            <p className="text-[10px] font-bold tracking-[.3em] text-[#8a6d1d]">CONFIDENCIAL</p>
            <p className="mt-1 font-display text-base font-extrabold text-[#2a2110]">MISIÓN ESPECIAL</p>
          </div>
        </motion.div>
        <svg viewBox="0 0 288 208" className="absolute inset-0 z-20 drop-shadow-2xl">
          <defs><linearGradient id="sb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--primary)" /><stop offset="1" stopColor="color-mix(in srgb, var(--primary) 45%, #000)" /></linearGradient></defs>
          <path d="M0 40 L144 150 L288 40 V208 H0 Z" fill="url(#sb)" />
          <path d="M0 208 L110 110 M288 208 L178 110" stroke="rgba(0,0,0,.22)" strokeWidth="2" fill="none" />
        </svg>
        {/* la solapa */}
        <motion.svg viewBox="0 0 288 208" className="absolute inset-0 z-30" style={{ transformOrigin: '50% 20%', transformStyle: 'preserve-3d' }}
          animate={abierto ? { rotateX: 180 } : { rotateX: 0 }} transition={{ delay: .3, duration: .8 }}>
          <path d="M0 40 L144 150 L288 40 L288 0 L0 0 Z" fill="color-mix(in srgb, var(--primary) 82%, #fff)" stroke="rgba(0,0,0,.2)" />
        </motion.svg>
        <motion.div className="absolute left-1/2 top-[45%] z-40 grid h-11 w-11 -translate-x-1/2 place-items-center rounded-full bg-[#7a1020] text-[#f4c9d0] shadow-lg"
          animate={abierto ? { scale: 1.6, opacity: 0 } : { scale: 1, opacity: 1 }} transition={{ duration: .4 }}><Icon n="star" size={20} /></motion.div>
      </motion.div>
    </div>
  )
}

function Caja({ abierto, quieto }: P) {
  const cerrojos = [0, 1, 2]
  return (
    <div className="relative h-64 w-64" style={{ perspective: 1000 }}>
      <div className="absolute inset-0 rounded-3xl border-4 border-line bg-black shadow-2xl"
        style={{ background: 'radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--primary) 60%, #fff) 0%, #1a1a1a 70%)' }}>
        <motion.div className="grid h-full place-items-center text-center" animate={{ opacity: abierto ? 1 : 0 }} transition={{ delay: 1.2 }}>
          <p className="font-display text-sm font-extrabold uppercase tracking-widest text-onprimary">Misión<br />desbloqueada</p>
        </motion.div>
      </div>
      <motion.div className="absolute inset-0 rounded-3xl border-4 border-line"
        style={{ transformOrigin: 'left center', background: 'linear-gradient(145deg, #3a3d46, #14151a 60%, #2a2c34)', boxShadow: 'inset 0 0 0 6px rgba(255,255,255,.06)' }}
        animate={abierto ? { rotateY: -112 } : { rotateY: 0 }} transition={{ delay: 1.2, duration: .9, type: 'spring', damping: 18 }}>
        {cerrojos.map((i) => (
          <motion.span key={i} className="absolute right-[-6px] h-7 w-5 rounded bg-[#cfd3dc]" style={{ top: 34 + i * 64 }}
            animate={abierto ? { x: 14 } : { x: 0 }} transition={{ delay: .9 + i * .12, duration: .3 }} />
        ))}
        <div className="absolute inset-8 grid place-items-center rounded-full border-4 border-[#8d92a0]"
          style={{ background: 'conic-gradient(from 20deg, #4a4e5a, #c9ceda, #4a4e5a, #9aa0ae, #4a4e5a)' }}>
          <motion.div className="grid h-24 w-24 place-items-center rounded-full bg-[#14151a]" animate={abierto ? { rotate: 900 } : quieto ? {} : { rotate: [0, 8, -8, 0] }}
            transition={abierto ? { duration: 1.2, ease: 'easeInOut' } : { repeat: Infinity, duration: 5 }}>
            <span className="h-14 w-1.5 rounded bg-primary" /><span className="absolute h-1.5 w-14 rounded bg-primary/60" />
          </motion.div>
        </div>
      </motion.div>
    </div>
  )
}

function Credencial({ abierto, quieto }: P) {
  return (
    <div className="relative flex h-80 w-60 flex-col items-center" style={{ perspective: 1000 }}>
      <span className="h-10 w-3 rounded bg-primary/70" />
      <motion.div className="relative origin-top" style={{ transformStyle: 'preserve-3d', width: 224, height: 270 }}
        animate={abierto ? { rotateY: 180, rotate: 0 } : quieto ? { rotate: 0 } : { rotate: [-4, 4, -4] }}
        transition={abierto ? { delay: .4, duration: 1, type: 'spring', damping: 14 } : { repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}>
        <div className="absolute inset-0 flex flex-col items-center rounded-2xl border border-line bg-surface p-5 shadow-2xl" style={{ backfaceVisibility: 'hidden' }}>
          <span className="mb-3 h-2 w-14 rounded-full bg-bg" />
          <div className="grid h-24 w-24 place-items-center rounded-xl bg-bg text-primary"><Icon n="eye" size={44} /></div>
          <p className="mt-4 text-[10px] font-bold tracking-[.3em] text-muted">NIVEL DE ACCESO</p>
          <p className="font-display text-lg font-extrabold text-primary">CLASIFICADO</p>
          <div className="mt-auto h-8 w-full rounded bg-bg" style={{ backgroundImage: 'repeating-linear-gradient(90deg, var(--ink) 0 2px, transparent 2px 5px)', opacity: .7 }} />
        </div>
        <div className="absolute inset-0 grid place-items-center overflow-hidden rounded-2xl border-2 border-primary bg-surface p-5 text-center shadow-2xl"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
          <motion.span className="absolute inset-x-0 h-1 bg-primary/80 blur-[2px]" initial={{ top: '0%' }} animate={abierto ? { top: ['0%', '100%', '0%'] } : {}} transition={{ delay: 1.1, duration: 1 }} />
          <div>
            <Icon n="check" size={46} className="mx-auto mb-2 text-primary" />
            <p className="font-display text-xl font-extrabold text-primary">ACCESO<br />CONCEDIDO</p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

function Tarjeta({ abierto, quieto }: P) {
  return (
    <div className="relative h-72 w-52" style={{ perspective: 1000 }}>
      <motion.div className="absolute -inset-3 rounded-[2rem] opacity-70 blur-xl" style={{ background: 'conic-gradient(from 0deg, var(--primary), var(--accent), var(--primary))' }}
        animate={quieto ? {} : { rotate: 360 }} transition={{ repeat: Infinity, duration: 8, ease: 'linear' }} />
      <motion.div className="relative h-full w-full" style={{ transformStyle: 'preserve-3d' }}
        animate={abierto ? { rotateY: 180, scale: 1.08 } : quieto ? {} : { y: [0, -10, 0] }}
        transition={abierto ? { delay: .4, duration: 1.1, type: 'spring', damping: 15 } : { repeat: Infinity, duration: 3.5, ease: 'easeInOut' }}>
        <div className="absolute inset-0 grid place-items-center rounded-3xl border-2 border-primary bg-surface" style={{ backfaceVisibility: 'hidden' }}>
          <span className="glow-text font-display text-[7rem] font-extrabold leading-none">?</span>
        </div>
        <div className="absolute inset-0 grid place-items-center rounded-3xl bg-[linear-gradient(145deg,var(--primary),var(--accent))] p-4 text-center text-onprimary"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
          <div><Icon n="star" size={52} className="mx-auto mb-2" /><p className="font-display text-xl font-extrabold uppercase">Capitán<br />elegido</p></div>
        </div>
      </motion.div>
    </div>
  )
}
