/** Juegos dentro de una misión: trivia con reloj, ruleta de retos y memotest.
 *  Cada uno termina llamando a enviar() con su resultado; los puntos los decide el servidor. */
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { confeti, sonar, vibrar } from '../lib/fx'
import type { Mision } from '../lib/types'
import { Icon } from '../ui/Icon'

type Enviar = (r: Record<string, unknown>) => Promise<boolean>
const SEG = 15

/* ───────────── Trivia: una pregunta por vez, quince segundos cada una ───────────── */
export function Trivia({ m, enviar }: { m: Mision; enviar: Enviar }) {
  const qs = m.ajustes.preguntas ?? []
  const [i, setI] = useState(-1)                      // -1: antes de empezar
  const [elegida, setElegida] = useState<number | null>(null)
  const [aciertos, setAciertos] = useState(0)
  const [resto, setResto] = useState(SEG)
  const [racha, setRacha] = useState(0)
  const mandado = useRef(false)
  const caja = useRef<HTMLDivElement>(null)
  const q = qs[i]
  useEffect(() => { if (i === 0) setTimeout(() => caja.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80) }, [i])

  useEffect(() => {
    if (i < 0 || i >= qs.length || elegida !== null) return
    if (resto <= 0) { responder(-1); return }
    const t = setTimeout(() => setResto((r) => r - 1), 1000)
    return () => clearTimeout(t)
  }, [i, resto, elegida])  // eslint-disable-line

  useEffect(() => {
    if (i === qs.length && !mandado.current) { mandado.current = true; setTimeout(() => enviar({ aciertos }), 1400) }
  }, [i])  // eslint-disable-line

  const responder = (k: number) => {
    if (elegida !== null) return
    setElegida(k)
    const bien = k === q.ok
    if (bien) { setAciertos((a) => a + 1); setRacha((r) => r + 1); vibrar(25); sonar(racha >= 1 ? 'puntos' : 'moneda'); confeti(['#ffffff', '#f6d7a7', '#f0a8c4'], 30, .5, .62, .6) }
    else { setRacha(0); vibrar([60, 40, 60]); sonar('error') }
    setTimeout(() => { setElegida(null); setResto(SEG); setI((x) => x + 1) }, 1300)
  }

  if (i < 0) return (
    <div className="space-y-4 text-center">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[['5', 'preguntas'], [`${SEG}s`, 'por pregunta'], ['+40', 'por acierto']].map(([v, t]) => (
          <div key={t} className="rounded-xl bg-bg py-3"><b className="block font-display text-2xl text-primary">{v}</b><span className="text-[10px] uppercase tracking-wider text-muted">{t}</span></div>))}
      </div>
      <motion.button whileTap={{ scale: .95 }} className="btn btn-primary w-full" onClick={() => { setI(0); vibrar(20) }}>¡Empezar la trivia!</motion.button>
    </div>)

  if (i >= qs.length) return (
    <motion.div initial={{ scale: .8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-6 text-center">
      <p className="label">Resultado</p>
      <p className="glow-text font-display text-6xl font-extrabold">{aciertos}/{qs.length}</p>
      <p className="mt-2 text-sm text-muted">{aciertos === qs.length ? '¡Perfecto! Bonus de 50 puntos.' : aciertos >= 3 ? '¡Muy bien!' : 'La próxima sale mejor.'}</p>
      <p className="mt-4 text-xs text-muted">Sumando puntos…</p>
    </motion.div>)

  return (
    <div ref={caja} className="scroll-mt-2 space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="text-muted">Pregunta {i + 1} de {qs.length}</span>
        <AnimatePresence>{racha >= 2 && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="rounded-full bg-primary/20 px-2.5 py-1 text-primary">🔥 Racha de {racha}</motion.span>}</AnimatePresence>
        <span className={`tabular-nums ${resto <= 5 ? 'text-red-400' : 'text-primary'}`}>{resto}s</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-bg">
        <motion.div key={i} className="h-full rounded-full" style={{ background: resto <= 5 ? '#f87171' : 'linear-gradient(90deg,var(--primary),var(--accent))' }}
          initial={{ width: '100%' }} animate={{ width: elegida !== null ? undefined : '0%' }} transition={{ duration: SEG, ease: 'linear' }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: .3 }} className="space-y-3">
          <p className="font-display text-xl font-bold leading-snug">{q.p}</p>
          {q.o.map((o, k) => {
            const res = elegida === null ? '' : k === q.ok ? 'border-emerald-400 bg-emerald-500/20' : k === elegida ? 'border-red-400 bg-red-500/20' : 'opacity-40'
            return (
              <motion.button key={k} onClick={() => responder(k)} disabled={elegida !== null} whileTap={{ scale: .97 }}
                animate={elegida !== null && k === elegida && k !== q.ok ? { x: [0, -8, 8, -5, 5, 0] } : elegida !== null && k === q.ok ? { scale: [1, 1.04, 1] } : {}}
                className={`relative flex w-full items-center gap-3 rounded-xl border-2 border-line bg-bg px-4 py-3.5 text-left font-semibold transition-colors hover:border-primary/60 ${res}`}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface text-xs font-bold">{String.fromCharCode(65 + k)}</span>
                <span className="flex-1">{o}</span>
                {elegida !== null && k === q.ok && <Icon n="check" size={20} className="text-emerald-300" />}
                {elegida !== null && k === q.ok && k === elegida && (
                  <motion.b className="pointer-events-none absolute right-12 font-display text-2xl text-emerald-300" initial={{ y: 0, opacity: 0, scale: .5 }} animate={{ y: -34, opacity: [0, 1, 1, 0], scale: 1.2 }} transition={{ duration: 1.1 }}>+40</motion.b>)}
              </motion.button>)
          })}
        </motion.div>
      </AnimatePresence>
    </div>)
}

/* ───────────── Ruleta de retos ───────────── */
export function Ruleta({ m, enviar }: { m: Mision; enviar: Enviar }) {
  const retos = m.ajustes.retos ?? []
  const n = retos.length || 1
  const quieto = useReducedMotion()
  const [giro, setGiro] = useState(0)
  const [toco, setToco] = useState<number | null>(null)
  const [girando, setGirando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const paso = 360 / n
  const reto = useRef<HTMLDivElement>(null)
  useEffect(() => { if (toco !== null) setTimeout(() => reto.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 350) }, [toco])

  const girar = () => {
    if (girando) return
    const k = Math.floor(Math.random() * n)
    // la porción k tiene su centro en k*paso; la flecha está arriba (0°)
    const destino = giro - (giro % 360) + 360 * 6 + (360 - k * paso) + (Math.random() - .5) * paso * .6
    setToco(null); setGirando(true); setGiro(destino); vibrar(20)
    if (!quieto) { let t = 0; for (let k = 0; k < 26; k++) { t += 40 + k * k * 0.42; window.setTimeout(() => { sonar('golpe'); if (k % 3 === 0) vibrar(6) }, t) } }
    setTimeout(() => { setToco(k); setGirando(false); vibrar([40, 30, 80]); sonar('puntos'); confeti(['#ffffff', '#f6d7a7', '#f0a8c4'], 70, .5, .45) }, quieto ? 300 : 4200)
  }
  const colores = ['var(--primary)', 'var(--surface2)', 'var(--accent)', 'var(--surface2)']
  const r = 120, porciones = useMemo(() => retos.map((_, k) => {
    const a0 = (k * paso - paso / 2 - 90) * Math.PI / 180, a1 = (k * paso + paso / 2 - 90) * Math.PI / 180
    return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 0 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`
  }), [retos, paso])

  return (
    <div className="space-y-5">
      <div className="relative mx-auto aspect-square w-full max-w-[290px]">
        <div className="absolute left-1/2 top-[-6px] z-10 -translate-x-1/2 drop-shadow-[0_4px_8px_rgba(0,0,0,.5)]">
          <svg width="30" height="34" viewBox="0 0 30 34"><path d="M15 34L2 8a14 14 0 0126 0z" fill="var(--ink)" /><circle cx="15" cy="11" r="4" fill="var(--primary)" /></svg>
        </div>
        <motion.svg viewBox="-128 -128 256 256" className="h-full w-full" animate={{ rotate: giro }}
          transition={{ duration: quieto ? 0 : 4.1, ease: [0.12, 0.8, 0.18, 1] }}>
          <circle r="127" fill="var(--bg)" stroke="var(--primary)" strokeWidth="3" />
          {porciones.map((d, k) => <path key={k} d={d} fill={colores[k % 4]} stroke="var(--bg)" strokeWidth="2" />)}
          {retos.map((_, k) => {
            const a = (k * paso - 90) * Math.PI / 180
            return <text key={k} x={82 * Math.cos(a)} y={82 * Math.sin(a)} textAnchor="middle" dominantBaseline="central"
              fontSize="22" fontWeight="800" fill={k % 2 ? 'var(--ink)' : 'var(--on-primary)'} transform={`rotate(${k * paso} ${82 * Math.cos(a)} ${82 * Math.sin(a)})`}>{k + 1}</text>
          })}
          {Array.from({ length: n * 2 }, (_, k) => { const a = k * (180 / n) * Math.PI / 180; return <circle key={k} cx={121 * Math.cos(a)} cy={121 * Math.sin(a)} r="2.6" fill="var(--accent)" /> })}
          <circle r="26" fill="var(--bg)" stroke="var(--primary)" strokeWidth="3" />
        </motion.svg>
        <button onClick={girar} disabled={girando || toco !== null} className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[11px] font-extrabold uppercase text-primary">
          {girando ? '' : toco === null ? 'Girar' : ''}
        </button>
      </div>
      <AnimatePresence mode="wait">
        {toco === null ? (
          <motion.button key="g" exit={{ opacity: 0 }} whileTap={{ scale: .95 }} className="btn btn-primary w-full" disabled={girando} onClick={girar}>{girando ? 'Girando…' : 'Girar la ruleta'}</motion.button>
        ) : (
          <motion.div key="r" ref={reto} initial={{ opacity: 0, y: 20, scale: .9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 14 }} className="space-y-4">
            <div className="rounded-2xl border-2 border-primary bg-primary/10 p-5 text-center">
              <p className="label">Reto {toco + 1}</p>
              <p className="mt-1 font-display text-xl font-extrabold leading-snug">{retos[toco]}</p>
            </div>
            <button className="btn btn-primary w-full" disabled={ocupado} onClick={async () => { setOcupado(true); const ok = await enviar({ reto: toco }); if (!ok) setOcupado(false) }}>{ocupado ? 'Avisando…' : '¡Lo cumplimos!'}</button>
          </motion.div>)}
      </AnimatePresence>
    </div>)
}

/* ───────────── Memotest: seis parejas ───────────── */
const FICHAS = ['crown', 'heart', 'star', 'diamond', 'music', 'camera']
export function Memotest({ enviar }: { enviar: Enviar }) {
  const cartas = useMemo(() => {
    const a = [...FICHAS, ...FICHAS].map((f, i) => ({ f, id: i }))
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
    return a
  }, [])
  const [vistas, setVistas] = useState<number[]>([])
  const [listas, setListas] = useState<Set<string>>(new Set())
  const [mov, setMov] = useState(0)
  const [empezo, setEmpezo] = useState<number | null>(null)
  const [, tic] = useState(0)
  const mandado = useRef(false)
  useEffect(() => { if (!empezo || listas.size === FICHAS.length) return; const t = setInterval(() => tic((x) => x + 1), 500); return () => clearInterval(t) }, [empezo, listas.size])

  const tocar = (k: number) => {
    if (vistas.length === 2 || vistas.includes(k) || listas.has(cartas[k].f)) return
    if (!empezo) setEmpezo(Date.now())
    vibrar(10)
    const v = [...vistas, k]; setVistas(v)
    if (v.length === 2) {
      setMov((x) => x + 1)
      if (cartas[v[0]].f === cartas[v[1]].f) {
        const nl = new Set(listas).add(cartas[k].f)
        setTimeout(() => { setListas(nl); setVistas([]); vibrar(30); sonar('moneda') }, 450)
        if (nl.size === FICHAS.length && !mandado.current) { mandado.current = true; setTimeout(() => enviar({ movimientos: mov + 1, segundos: Math.round((Date.now() - (empezo ?? Date.now())) / 1000) }), 1300) }
      } else setTimeout(() => setVistas([]), 800)
    }
  }
  const seg = empezo ? Math.round((Date.now() - empezo) / 1000) : 0
  const fin = listas.size === FICHAS.length

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs font-bold"><span className="text-muted">Movimientos: <b className="text-ink">{mov}</b></span><span className="text-muted">Parejas: <b className="text-ink">{listas.size}/{FICHAS.length}</b></span><span className="tabular-nums text-primary">{seg}s</span></div>
      <div className="grid grid-cols-4 gap-2.5" style={{ perspective: 800 }}>
        {cartas.map((c, k) => {
          const abierta = vistas.includes(k) || listas.has(c.f)
          return (
            <motion.button key={c.id} onClick={() => tocar(k)} aria-label={abierta ? c.f : 'Carta tapada'} className="relative aspect-[3/4]"
              animate={{ rotateY: abierta ? 180 : 0, scale: listas.has(c.f) ? [1, 1.08, 1] : 1 }} transition={{ duration: .4 }} style={{ transformStyle: 'preserve-3d' }}>
              <span className="absolute inset-0 grid place-items-center rounded-xl border border-line" style={{ backfaceVisibility: 'hidden', background: 'linear-gradient(135deg,var(--surface2),var(--bg))' }}>
                <span className="font-display text-lg font-extrabold text-primary/60">XV</span>
              </span>
              <span className="absolute inset-0 grid place-items-center rounded-xl" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: listas.has(c.f) ? 'linear-gradient(135deg,var(--primary),var(--accent))' : 'var(--surface)' }}>
                <Icon n={c.f} size={28} className={listas.has(c.f) ? 'text-onprimary' : 'text-primary'} />
              </span>
            </motion.button>)
        })}
      </div>
      {fin ? <p className="text-center font-display text-lg font-bold text-primary">¡Completo en {mov} movimientos! Sumando puntos…</p>
        : <p className="text-center text-xs text-muted">Tocá dos cartas para darlas vuelta.</p>}
    </div>)
}
