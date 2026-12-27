import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { createPortal } from 'react-dom'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

export function Progreso({ valor, className = '' }: { valor: number; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-surface2 ${className}`} role="progressbar" aria-valuenow={Math.round(valor * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, var(--primary), var(--accent))' }}
        initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, valor)) * 100}%` }} transition={{ type: 'spring', stiffness: 80, damping: 18 }} />
    </div>
  )
}

/** Hoja que sube desde abajo (detalle de misión, avisos). */
export function Hoja({ abierta, onCerrar, titulo, children }: { abierta: boolean; onCerrar: () => void; titulo?: string; children: ReactNode }) {
  const arrastre = useDragControls()   // se arrastra SOLO desde la manija: el resto de la hoja desliza su contenido (iPhone)
  useEffect(() => {
    if (!abierta) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [abierta, onCerrar])
  return createPortal(
    <AnimatePresence>
      {abierta && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCerrar} />
          <motion.div role="dialog" aria-modal="true" aria-label={titulo}
            className="relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[1.75rem] border border-line bg-surface safe-b"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            drag="y" dragListener={false} dragControls={arrastre} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => i.offset.y > 100 && onCerrar()}>
            <div className="flex shrink-0 cursor-grab touch-none items-center justify-center pb-1 pt-3 active:cursor-grabbing" onPointerDown={(e) => arrastre.start(e)}>
              <span className="h-1.5 w-12 rounded-full bg-line" />
            </div>
            <button onClick={onCerrar} aria-label="Cerrar ventana" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-surface/90 text-muted shadow-lg backdrop-blur transition hover:bg-bg hover:text-ink"><Icon n="x" size={18} /></button>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8 pt-3" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>, document.body
  )
}

// ── avisos flotantes ──
type Toast = { id: number; texto: string; tipo: 'ok' | 'error' | 'info' }
const Ctx = createContext<(t: string, tipo?: Toast['tipo']) => void>(() => {})
export const useToast = () => useContext(Ctx)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [ts, setTs] = useState<Toast[]>([])
  const n = useRef(0)
  const mostrar = useCallback((texto: string, tipo: Toast['tipo'] = 'info') => {
    const id = ++n.current
    setTs((a) => [...a.slice(-2), { id, texto, tipo }])
    setTimeout(() => setTs((a) => a.filter((x) => x.id !== id)), 4200)
  }, [])
  return (
    <Ctx.Provider value={mostrar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 p-3 safe-t" aria-live="polite">
        <AnimatePresence>
          {ts.map((t) => (
            <motion.div key={t.id} layout initial={{ y: -30, opacity: 0, scale: .96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ opacity: 0, y: -20 }}
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface2 px-4 py-3 text-sm shadow-2xl">
              <span className={t.tipo === 'error' ? 'text-red-400' : 'text-primary'}><Icon n={t.tipo === 'error' ? 'x' : t.tipo === 'ok' ? 'check' : 'bell'} size={18} /></span>
              <span>{t.texto}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

/** Indicador de conexión: avisa cuando se corta y se recupera solo. */
export function useEnLinea() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const a = () => setOn(true), b = () => setOn(false)
    addEventListener('online', a); addEventListener('offline', b)
    return () => { removeEventListener('online', a); removeEventListener('offline', b) }
  }, [])
  return on
}
export function BannerRed({ enLinea, fallo }: { enLinea: boolean; fallo: boolean }) {
  const mal = !enLinea || fallo
  return (
    <AnimatePresence>
      {mal && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden bg-amber-500/15 text-amber-200" role="status">
          <div className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold safe-t">
            <Icon n="wifi" size={14} /> Sin conexión estable. Tu progreso está a salvo: seguimos intentando.
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center fondo">
      <div className="flex flex-col items-center gap-4">
        <motion.div className="h-12 w-12 rounded-full border-2 border-line border-t-primary" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} />
        <p className="text-sm text-muted">{texto}</p>
      </div>
    </div>
  )
}

export function Pantalla({ titulo, texto, icono = 'lock', children }: { titulo: string; texto: string; icono?: string; children?: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center fondo p-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-surface text-primary"><Icon n={icono} size={30} /></div>
        <h1 className="mb-2 text-2xl font-bold">{titulo}</h1>
        <p className="mb-6 text-muted">{texto}</p>
        {children}
      </div>
    </div>
  )
}

export const Marca = ({ pie = false }: { pie?: boolean }) => (
  <p className={`flex items-center justify-center gap-2 text-[11px] tracking-[.18em] uppercase text-muted ${pie ? 'py-6' : ''}`}>
    Captain Experience by <img src="/iconos/horizontal-blanco.svg" alt="Click Eterno" className="h-3 opacity-70" />
  </p>
)
