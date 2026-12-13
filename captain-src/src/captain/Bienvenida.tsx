import { motion } from 'motion/react'
import { useState } from 'react'
import { api, msg } from '../lib/api'
import { confeti, vibrar } from '../lib/fx'
import type { EstadoCapitan } from '../lib/types'
import { Icon } from '../ui/Icon'
import { Marca, useToast } from '../ui/bits'

const pad = (n: number) => String(n).padStart(2, '0')

/** "¡FELICITACIONES, MARTÍN! HAS SIDO ELEGIDO COMO CAPITÁN DE LA MESA 07." + aceptar. */
export function Bienvenida({ est, sesion, onAceptada }: { est: EstadoCapitan; sesion: string; onAceptada: () => void }) {
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()
  const nombre = (est.equipo.capitan ?? '').trim().split(/\s+/)[0] || 'CAPITÁN'
  const reglas = [
    ['users', 'Tu mesa es tu equipo', 'Elegí un nombre, un emblema y un grito de guerra.'],
    ['target', 'Cumplí misiones', 'Fotos, videos, acertijos y desafíos durante toda la fiesta.'],
    ['trophy', 'Sumá puntos', 'Cada misión aprobada suma. ¡Subí de nivel con tu mesa!'],
  ]
  const aceptar = async () => {
    setEnviando(true)
    const r = await api.aceptar(sesion)
    if (!r.ok) { setEnviando(false); toast(msg(r.error), 'error'); return }
    vibrar([30, 40, 30]); confeti(['#d4af37', '#ffffff', '#f1dfae', '#ff2fd0', '#3d7bff'])
    onAceptada()
  }
  return (
    <div className="fondo relative min-h-dvh overflow-hidden px-6 py-10 safe-t">
      <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-md flex-col justify-center">
        <motion.div initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}
          className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-full bg-primary text-onprimary shadow-[0_0_60px_-5px_var(--primary)]"><Icon n="crown" size={38} /></motion.div>
        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2 }}
          className="glow-text text-center text-[1.9rem] font-extrabold uppercase leading-tight">¡Felicitaciones,<br />{nombre}!</motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .5 }}
          className="mt-4 text-center text-sm font-bold uppercase tracking-[.12em]">Has sido elegido como capitán de la mesa {pad(est.equipo.mesa)}.</motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .7 }} className="mt-4 text-center text-muted">
          {est.evento.textos.mision ?? 'Tu misión será liderar a tu equipo y convertirlo en el protagonista de esta noche.'}
        </motion.p>
        <ul className="my-8 space-y-3">
          {reglas.map(([i, t, d], k) => (
            <motion.li key={t} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .9 + k * .15 }} className="card flex items-center gap-4 p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-bg text-primary"><Icon n={i} /></span>
              <span><b className="block text-sm">{t}</b><span className="text-xs text-muted">{d}</span></span>
            </motion.li>
          ))}
        </ul>
        <motion.button onClick={aceptar} disabled={enviando} className="btn btn-primary w-full" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }} whileTap={{ scale: .96 }}>
          {enviando ? 'Un momento…' : 'Acepto la misión'}
        </motion.button>
        <Marca pie />
      </div>
    </div>
  )
}
