/** Todo lo que festeja: monedas que vuelan al contador, cofres sorpresa, logros,
 *  subir de nivel y pasar a otra mesa. Cada festejo pasa una vez y se apaga con "menos movimiento". */
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
const arriba = (n: React.ReactNode) => createPortal(n, document.body)
import { confeti, fuegos, sonar, vibrar } from '../lib/fx'
import type { EstadoCapitan } from '../lib/types'
import { Icon } from '../ui/Icon'

const ORO = ['#ffffff', '#f6d7a7', '#f0a8c4', '#d4af37', '#ffe9a8']

/* ───────── el contador de puntos de arriba ───────── */
export function PildoraPuntos({ puntos }: { puntos: number }) {
  const mv = useMotionValue(puntos), txt = useTransform(mv, (v) => Math.round(v).toLocaleString('es-AR'))
  const antes = useRef(puntos)
  const [suma, setSuma] = useState<{ id: number; n: number } | null>(null)
  useEffect(() => {
    const d = puntos - antes.current; antes.current = puntos
    if (d <= 0) { mv.set(puntos); return }
    setSuma({ id: Date.now(), n: d })
    const c = animate(mv, puntos, { duration: 1.2, delay: .75, ease: 'easeOut' })
    return () => c.stop()
  }, [puntos, mv])
  return (
    <div id="cx-pill" className="relative">
      <motion.div key={suma?.id ?? 0} animate={suma ? { scale: [1, 1, 1.25, .95, 1.08, 1] } : {}} transition={{ duration: 1.6, times: [0, .45, .6, .75, .88, 1] }}
        className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-display text-sm font-extrabold tabular-nums text-onprimary shadow-[0_6px_22px_-6px_var(--primary)]"
        style={{ background: 'linear-gradient(135deg,var(--primary),var(--accent))' }}>
        <Moneda size={16} /><motion.span>{txt}</motion.span>
      </motion.div>
      <AnimatePresence>
        {suma && (
          <motion.span key={suma.id} className="pointer-events-none absolute -bottom-6 right-1 font-display text-sm font-extrabold text-primary"
            initial={{ opacity: 0, y: 0 }} animate={{ opacity: [0, 1, 1, 0], y: [0, 4, 10, 18] }} transition={{ duration: 1.8, delay: .9 }} onAnimationComplete={() => setSuma(null)}>
            +{suma.n}
          </motion.span>)}
      </AnimatePresence>
    </div>)
}

export const Moneda = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#f5c542" stroke="#b8860b" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="7.5" fill="none" stroke="#fff3c4" strokeWidth="1" opacity=".8" />
    <path d="M12 7.2l1.4 2.9 3.2.4-2.3 2.2.6 3.2L12 14.4l-2.9 1.5.6-3.2-2.3-2.2 3.2-.4z" fill="#fff8dc" />
  </svg>)

/* ───────── lluvia de monedas hacia el contador ───────── */
export function Monedas({ lluvia }: { lluvia: { id: number; n: number } | null }) {
  const quieto = useReducedMotion()
  const [destino, setDestino] = useState({ x: 0, y: 0 })
  useEffect(() => {
    if (!lluvia) return
    const r = document.getElementById('cx-pill')?.getBoundingClientRect()
    setDestino(r ? { x: r.left + r.width / 2 - innerWidth / 2, y: r.top + r.height / 2 - innerHeight / 2 } : { x: innerWidth / 2 - 40, y: -innerHeight / 2 + 40 })
    vibrar([20, 30, 20, 30, 20])
    const n = Math.min(12, 4 + Math.floor(lluvia.n / 25))
    const ts = Array.from({ length: n }, (_, i) => setTimeout(() => sonar('moneda'), 650 + i * 70))
    return () => ts.forEach(clearTimeout)
  }, [lluvia])
  if (!lluvia || quieto) return null
  const n = Math.min(12, 4 + Math.floor(lluvia.n / 25))
  return arriba(
    <div key={lluvia.id} className="pointer-events-none fixed inset-0 z-[75] grid place-items-center" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2, rx = Math.cos(a) * (70 + (i % 3) * 25), ry = Math.sin(a) * (60 + (i % 2) * 30)
        return (
          <motion.span key={i} className="absolute"
            initial={{ x: 0, y: 40, scale: 0, opacity: 0 }}
            animate={{ x: [0, rx, destino.x, destino.x], y: [40, ry, destino.y, destino.y], scale: [0, 1.4, .5, .1], opacity: [0, 1, 1, 0], rotate: [0, 180, 540, 560] }}
            transition={{ duration: 1.45, delay: .1 + i * .07, times: [0, .32, .9, 1], ease: ['easeOut', [0.5, 0, 0.9, 0.6], 'linear'] }}>
            <Moneda size={30} />
          </motion.span>)
      })}
    </div>)
}

/* ───────── pasar a otra mesa ───────── */
export function BannerRanking({ pos, onFin }: { pos: number | null; onFin: () => void }) {
  useEffect(() => { if (!pos) return; sonar('puntos'); vibrar([30, 30, 60]); const t = setTimeout(onFin, 2600); return () => clearTimeout(t) }, [pos])  // eslint-disable-line
  return arriba(
    <AnimatePresence>
      {pos && (
        <motion.div key={pos} className="pointer-events-none fixed inset-x-0 top-[22%] z-[72] flex justify-center px-6"
          initial={{ opacity: 0, scale: .4, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, y: -60, scale: .9 }} transition={{ type: 'spring', damping: 11 }}>
          <div className="relative overflow-hidden rounded-3xl px-7 py-5 text-center text-onprimary shadow-[0_20px_60px_-10px_var(--primary)]"
            style={{ background: 'linear-gradient(135deg,var(--primary),var(--accent))' }}>
            <motion.span className="absolute inset-0" style={{ background: 'linear-gradient(110deg,transparent 30%,rgba(255,255,255,.55) 50%,transparent 70%)' }}
              initial={{ x: '-120%' }} animate={{ x: '120%' }} transition={{ duration: .9, delay: .3 }} />
            <div className="flex items-center justify-center gap-1">
              {[0, 1, 2].map((i) => <motion.span key={i} animate={{ y: [6, -6, 6], opacity: [.4, 1, .4] }} transition={{ duration: .7, delay: i * .12, repeat: 3 }}>▲</motion.span>)}
            </div>
            <p className="mt-1 text-xs font-bold uppercase tracking-[.25em]">{pos === 1 ? '¡Están primeros!' : '¡Subieron en el ranking!'}</p>
            <p className="font-display text-6xl font-extrabold leading-none">#{pos}</p>
          </div>
        </motion.div>)}
    </AnimatePresence>)
}

/* ───────── rayos de luz que giran detrás de un premio ───────── */
const Rayos = ({ size = 420 }: { size?: number }) => (
  <motion.div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 rounded-full" aria-hidden="true"
    style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2,
      background: 'repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--primary) 45%, transparent) 0deg 10deg, transparent 10deg 24deg)',
      maskImage: 'radial-gradient(closest-side, #000 30%, transparent)', WebkitMaskImage: 'radial-gradient(closest-side, #000 30%, transparent)' }}
    initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: 120 }} transition={{ scale: { type: 'spring', damping: 14 }, rotate: { duration: 6, ease: 'linear' } }} />)

function Modal({ children, onCerrar }: { children: React.ReactNode; onCerrar: () => void }) {
  return arriba(
    <motion.div className="fixed inset-0 z-[70] grid place-items-center overflow-hidden bg-bg/90 px-8 text-center backdrop-blur-md"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.08 }} onClick={onCerrar}>
      <div className="relative" onClick={(e) => e.stopPropagation()}>{children}</div>
    </motion.div>)
}

/* ───────── subir de nivel ───────── */
export function ModalNivel({ nombre, onCerrar }: { nombre: string; onCerrar: () => void }) {
  useEffect(() => { sonar('nivel'); vibrar([80, 50, 80, 50, 160]); const t = setTimeout(() => fuegos(ORO, 6), 300); return () => clearTimeout(t) }, [])
  return (
    <Modal onCerrar={onCerrar}>
      <Rayos size={520} />
      <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 9, stiffness: 120 }}
        className="mx-auto mb-6 grid h-32 w-32 place-items-center rounded-full text-onprimary shadow-[0_0_100px_-5px_var(--primary)]"
        style={{ background: 'linear-gradient(135deg,var(--primary),var(--accent))' }}>
        <motion.span animate={{ y: [0, -6, 0] }} transition={{ repeat: 2, duration: .8, delay: .8 }}><Icon n="crown" size={64} /></motion.span>
      </motion.div>
      <motion.p initial={{ opacity: 0, letterSpacing: '.6em' }} animate={{ opacity: 1, letterSpacing: '.25em' }} transition={{ delay: .4, duration: .8 }} className="text-xs font-bold uppercase text-muted">¡Subieron de nivel!</motion.p>
      <motion.h2 initial={{ opacity: 0, scale: 2.2, filter: 'blur(12px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} transition={{ delay: .65, duration: .6, ease: [0.2, 0, 0, 1] }}
        className="glow-text mt-2 font-display text-[2.6rem] font-extrabold uppercase leading-none">{nombre}</motion.h2>
      <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }} whileTap={{ scale: .94 }} className="btn btn-primary mt-9" onClick={onCerrar}>¡Vamos!</motion.button>
    </Modal>)
}

/* ───────── logros ───────── */
export interface Logro { id: string; icono: string; nombre: string; texto: string }
export const LOGROS: (Logro & { ok: (e: EstadoCapitan) => boolean })[] = [
  { id: 'primera', icono: 'flag', nombre: 'Rompiendo el hielo', texto: 'Cumplieron la primera misión.', ok: (e) => e.completadas >= 1 },
  { id: 'tres', icono: 'bolt', nombre: 'En llamas', texto: 'Tres misiones cumplidas.', ok: (e) => e.completadas >= 3 },
  { id: 'podio', icono: 'trophy', nombre: 'En el podio', texto: 'Entraron entre las tres mejores mesas.', ok: (e) => !!e.ranking.posicion && e.ranking.posicion <= 3 && e.puntos > 0 },
  { id: 'primeros', icono: 'crown', nombre: 'La mesa número uno', texto: 'Llegaron al primer puesto.', ok: (e) => e.ranking.posicion === 1 && e.puntos > 0 },
  { id: 'cinco', icono: 'star', nombre: 'Imparables', texto: 'Cinco misiones cumplidas.', ok: (e) => e.completadas >= 5 },
  { id: 'leyenda', icono: 'diamond', nombre: 'Leyenda', texto: 'Llegaron al nivel máximo.', ok: (e) => !e.nivel.siguiente },
]
export const logrosVistos = {
  leer: (k: string): string[] => { try { return JSON.parse(sessionStorage.getItem('cx.l.' + k) ?? '[]') } catch { return [] } },
  guardar: (k: string, v: string[]) => { try { sessionStorage.setItem('cx.l.' + k, JSON.stringify(v)) } catch { /* nada */ } },
}

export function Medalla({ icono, size = 120, apagada = false }: { icono: string; size?: number; apagada?: boolean }) {
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <div className="absolute inset-0 rounded-full" style={{ background: apagada ? 'var(--surface2)' : 'conic-gradient(from 210deg, #f5c542, #fff3c4, #d4a017, #fff3c4, #f5c542)', boxShadow: apagada ? 'none' : '0 0 40px -8px #f5c542' }} />
      <div className="absolute rounded-full" style={{ inset: size * .09, background: apagada ? 'var(--bg)' : 'radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--primary) 85%, #fff), color-mix(in srgb, var(--primary) 70%, #000))' }} />
      <span className={`relative ${apagada ? 'text-muted' : 'text-white drop-shadow'}`}><Icon n={apagada ? 'lock' : icono} size={size * .4} /></span>
    </div>)
}

export function ModalLogro({ logro, onCerrar }: { logro: Logro; onCerrar: () => void }) {
  useEffect(() => { sonar('cofre'); vibrar([40, 40, 120]); const t = setTimeout(() => confeti(ORO, 120, .5, .45), 450); return () => clearTimeout(t) }, [])
  return (
    <Modal onCerrar={onCerrar}>
      <Rayos />
      <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-5 text-xs font-bold uppercase tracking-[.3em] text-primary">Logro desbloqueado</motion.p>
      <motion.div className="mx-auto w-fit" initial={{ scale: 0, rotateY: 0 }} animate={{ scale: 1, rotateY: 720 }} transition={{ scale: { type: 'spring', damping: 10 }, rotateY: { duration: 1.2, ease: [0.2, 0, 0, 1] } }}>
        <Medalla icono={logro.icono} size={140} />
      </motion.div>
      <motion.h2 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .9 }} className="mt-6 font-display text-3xl font-extrabold">{logro.nombre}</motion.h2>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1 }} className="mt-1 text-muted">{logro.texto}</motion.p>
      <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }} whileTap={{ scale: .94 }} className="btn btn-primary mt-8" onClick={onCerrar}>¡Genial!</motion.button>
    </Modal>)
}

/* ───────── cofre sorpresa ───────── */
function Cofre({ abierto, golpes, size = 150 }: { abierto: boolean; golpes: number; size?: number }) {
  return (
    <motion.div className="relative" style={{ width: size, height: size * .85 }}
      animate={abierto ? { y: [0, 10, 0] } : golpes ? { rotate: [0, -8 - golpes * 3, 8 + golpes * 3, -5, 0], scale: [1, 1.08, 1] } : { y: [0, -6, 0] }}
      transition={abierto ? { duration: .4 } : golpes ? { duration: .45 } : { repeat: Infinity, duration: 1.8, ease: 'easeInOut' }} key={golpes}>
      {/* luz que se escapa */}
      <motion.div className="absolute left-1/2 top-[38%] h-3 -translate-x-1/2 rounded-full bg-[#fff3c4] blur-md" animate={{ width: abierto ? 0 : [size * .3, size * .7, size * .3], opacity: abierto ? 0 : golpes / 3 + .2 }} transition={{ repeat: Infinity, duration: 1 }} />
      {/* base */}
      <div className="absolute inset-x-0 bottom-0 rounded-b-2xl rounded-t-md" style={{ height: '62%', background: 'linear-gradient(180deg, color-mix(in srgb, var(--primary) 80%, #000), color-mix(in srgb, var(--primary) 50%, #000))', boxShadow: 'inset 0 -6px 0 rgba(0,0,0,.25)' }}>
        <div className="absolute inset-y-0 left-[14%] w-[10%] bg-[#e7b93f]" /><div className="absolute inset-y-0 right-[14%] w-[10%] bg-[#e7b93f]" />
        <div className="absolute left-1/2 top-[8%] grid h-[38%] w-[20%] -translate-x-1/2 place-items-center rounded-md bg-[#f5c542] shadow"><span className="h-2 w-1.5 rounded bg-[#6b4a10]" /></div>
      </div>
      {/* tapa */}
      <motion.div className="absolute inset-x-[-3%] rounded-t-[40%_70%] rounded-b-md" style={{ top: 0, height: '42%', originY: 1, background: 'linear-gradient(180deg, color-mix(in srgb, var(--primary) 90%, #fff), color-mix(in srgb, var(--primary) 75%, #000))', boxShadow: 'inset 0 -5px 0 rgba(0,0,0,.2)' }}
        animate={abierto ? { rotateX: 0, y: -size * .45, rotate: -18, x: -size * .25, opacity: [1, 1, 0] } : {}} transition={{ duration: .7, ease: 'easeOut' }}>
        <div className="absolute inset-y-0 left-[14%] w-[10%] bg-[#e7b93f]" /><div className="absolute inset-y-0 right-[14%] w-[10%] bg-[#e7b93f]" />
      </motion.div>
    </motion.div>)
}

export function TarjetaCofre({ n, onAbrir }: { n: number; onAbrir: () => void }) {
  return (
    <motion.button onClick={onAbrir} className="card relative flex w-full items-center gap-4 overflow-hidden p-4 text-left"
      initial={{ opacity: 0, scale: .8, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', damping: 12 }}
      style={{ borderColor: 'color-mix(in srgb, var(--primary) 70%, transparent)', boxShadow: '0 0 40px -12px var(--primary)' }}>
      <motion.span className="absolute inset-0" style={{ background: 'linear-gradient(110deg,transparent 35%,color-mix(in srgb,var(--primary) 25%,transparent) 50%,transparent 65%)' }}
        animate={{ x: ['-100%', '100%'] }} transition={{ repeat: Infinity, duration: 2.2, repeatDelay: 1 }} />
      <span className="relative shrink-0"><Cofre abierto={false} golpes={0} size={64} /></span>
      <span className="relative min-w-0 flex-1"><b className="block font-display text-lg leading-tight">¡Cofre sorpresa!</b><span className="text-xs text-muted">{n > 1 ? `Tienen ${n} para abrir. ` : ''}Tocá para descubrir el premio.</span></span>
      <span className="relative grid h-7 min-w-7 place-items-center rounded-full bg-primary px-2 text-xs font-extrabold text-onprimary">{n}</span>
    </motion.button>)
}

export function ModalCofre({ abrir, onCerrar }: { abrir: () => Promise<number | null>; onCerrar: () => void }) {
  const [golpes, setGolpes] = useState(0)
  const [premio, setPremio] = useState<number | null>(null)
  const [abierto, setAbierto] = useState(false)
  const tocar = async () => {
    if (abierto) return
    const g = golpes + 1; setGolpes(g); sonar('golpe'); vibrar(30 + g * 20)
    if (g < 3) return
    setAbierto(true)
    const p = await abrir()
    setPremio(p ?? 0); sonar('cofre'); vibrar([60, 40, 60, 40, 200]); confeti(ORO, 160, .5, .5, 1.2)
  }
  return (
    <Modal onCerrar={premio !== null ? onCerrar : () => {}}>
      {abierto && <Rayos size={560} />}
      <p className="mb-8 text-xs font-bold uppercase tracking-[.3em] text-primary">{abierto ? 'Abriste el cofre' : 'Cofre sorpresa'}</p>
      <button onClick={tocar} className="mx-auto block" aria-label="Abrir el cofre"><Cofre abierto={abierto} golpes={golpes} size={170} /></button>
      <AnimatePresence mode="wait">
        {premio === null ? (
          <motion.div key="t" exit={{ opacity: 0 }} className="mt-8">
            <p className="font-display text-2xl font-extrabold">{abierto ? 'Abriendo…' : `¡Tocalo ${3 - golpes} ${3 - golpes === 1 ? 'vez' : 'veces'} más!`}</p>
            <div className="mt-3 flex justify-center gap-2">{[0, 1, 2].map((i) => <motion.span key={i} animate={{ scale: i < golpes ? [1, 1.5, 1] : 1 }} className={`h-3 w-3 rounded-full ${i < golpes ? 'bg-primary' : 'bg-surface2'}`} />)}</div>
          </motion.div>
        ) : (
          <motion.div key="p" className="mt-10" initial={{ opacity: 0, scale: .3 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', damping: 9 }}>
            <p className="text-sm text-muted">Ganaron</p>
            <p className="glow-text font-display text-7xl font-extrabold leading-none">+{premio}</p>
            <p className="mt-1 font-display text-lg font-bold">puntos extra</p>
            <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .8 }} className="btn btn-primary mt-7" onClick={onCerrar}>¡A seguir sumando!</motion.button>
          </motion.div>)}
      </AnimatePresence>
    </Modal>)
}
