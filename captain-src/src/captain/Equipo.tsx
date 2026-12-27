import { motion } from 'motion/react'
import { useState } from 'react'
import { api, msg } from '../lib/api'
import { confeti, vibrar } from '../lib/fx'
import { borrador } from '../lib/store'
import type { EstadoCapitan } from '../lib/types'
import { EMBLEMAS, Emblema, Icon } from '../ui/Icon'
import { Marca, useToast } from '../ui/bits'

const COLORES = ['#e11d48', '#f97316', '#facc15', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#94a3b8']

/** Crear (o editar) el equipo. Cada campo se puede encender o apagar desde la administración. */
export function ArmarEquipo({ est, sesion, onListo, edicion = false }: { est: EstadoCapitan; sesion: string; onListo: () => void; edicion?: boolean }) {
  const f = { nombre: true, avatar: true, color: true, grito: true, ...est.evento.campos_equipo }
  const k = `equipo.${est.evento.slug}.${est.equipo.mesa}`
  const ini = (n: string, v: string | null) => v ?? borrador.leer(`${k}.${n}`)
  const [capitan, setCapitan] = useState(ini('c', est.equipo.capitan))
  const [nombre, setNombre] = useState(ini('n', est.equipo.nombre))
  const [avatar, setAvatar] = useState(est.equipo.avatar ?? EMBLEMAS[0])
  const [color, setColor] = useState(est.equipo.color ?? COLORES[5])
  const [grito, setGrito] = useState(ini('g', est.equipo.grito))
  const [paso, setPaso] = useState(0)
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()
  const guarda = (n: string, v: string) => borrador.guardar(`${k}.${n}`, v)   // si se corta la conexión, no se pierde lo escrito

  const pasos = [
    { id: 'quien', ok: capitan.trim().length > 1 && (!f.nombre || nombre.trim().length > 1) },
    ...(f.avatar || f.color ? [{ id: 'imagen', ok: true }] : []),
    ...(f.grito ? [{ id: 'grito', ok: true }] : []),
  ]
  const ultimo = paso === pasos.length - 1
  const guardar = async () => {
    setEnviando(true)
    const r = await api.guardarEquipo(sesion, capitan, nombre, avatar, color, grito)
    setEnviando(false)
    if (!r.ok) { toast(msg(r.error), 'error'); if (r.error === 'nombre_en_uso' || r.error === 'falta_nombre_equipo') setPaso(0); return }
    ;['c', 'n', 'g'].forEach((x) => borrador.borrar(`${k}.${x}`))
    vibrar(40); if (!edicion) confeti([color, '#ffffff', 'var(--primary)'.startsWith('var') ? '#d4af37' : color])
    onListo()
  }

  return (
    <div className="fondo min-h-dvh px-5 pb-10 pt-8 safe-t">
      <div className="mx-auto max-w-md">
        <p className="label mb-1 text-center">{edicion ? 'Tu equipo' : `Paso ${paso + 1} de ${pasos.length}`}</p>
        <h1 className="mb-6 text-center text-2xl font-extrabold">{edicion ? 'Editá tu equipo' : 'Armá tu equipo'}</h1>

        {/* vista previa en vivo */}
        <motion.div layout className="card mb-6 flex items-center gap-4 p-4" style={{ borderColor: color }}>
          <Emblema avatar={f.avatar ? avatar : null} color={f.color ? color : null} size={60} />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold">{nombre.trim() || `Mesa ${est.equipo.mesa}`}</p>
            <p className="truncate text-xs text-muted">Capitán: {capitan.trim() || '—'} · Mesa {est.equipo.mesa}</p>
            {f.grito && grito.trim() && <p className="mt-1 truncate text-xs italic text-primary">“{grito.trim()}”</p>}
          </div>
        </motion.div>

        <motion.div key={pasos[paso].id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
          {pasos[paso].id === 'quien' && (<>
            <label className="block"><span className="label">Tu nombre</span>
              <input className="input mt-1.5" value={capitan} maxLength={60} autoComplete="given-name" onChange={(e) => { setCapitan(e.target.value); guarda('c', e.target.value) }} placeholder="Ej: Martín" /></label>
            {f.nombre && <label className="block"><span className="label">Nombre del equipo</span>
              <input className="input mt-1.5" value={nombre} maxLength={40} onChange={(e) => { setNombre(e.target.value); guarda('n', e.target.value) }} placeholder="Ej: Los Invencibles" /></label>}
          </>)}
          {pasos[paso].id === 'imagen' && (<>
            {f.avatar && <div><span className="label">Emblema</span>
              <div className="mt-2 grid grid-cols-6 gap-2">{EMBLEMAS.map((e) => (
                <button key={e} onClick={() => { setAvatar(e); vibrar(15) }} aria-label={e} aria-pressed={avatar === e}
                  className={`grid aspect-square place-items-center rounded-xl border-2 ${avatar === e ? 'border-primary bg-surface2 text-primary' : 'border-line text-muted'}`}><Icon n={e} /></button>))}</div></div>}
            {f.color && <div><span className="label">Color</span>
              <div className="mt-2 flex flex-wrap gap-3">{COLORES.map((c) => (
                <button key={c} onClick={() => { setColor(c); vibrar(15) }} aria-label={c} aria-pressed={color === c}
                  className="h-10 w-10 rounded-full border-2" style={{ background: c, borderColor: color === c ? 'var(--ink)' : 'transparent', boxShadow: color === c ? `0 0 0 3px ${c}55` : 'none' }} />))}</div></div>}
          </>)}
          {pasos[paso].id === 'grito' && (
            <label className="block"><span className="label">Grito de guerra (opcional)</span>
              <textarea className="input mt-1.5 h-28 resize-none" value={grito} maxLength={140} onChange={(e) => { setGrito(e.target.value); guarda('g', e.target.value) }} placeholder="¡Mesa 7, nadie nos frena!" />
              <span className="mt-1 block text-right text-xs text-muted">{grito.length}/140</span></label>)}
        </motion.div>

        <div className="mt-8 flex gap-3">
          {paso > 0 && <button className="btn btn-ghost" onClick={() => setPaso(paso - 1)}>Atrás</button>}
          <button className="btn btn-primary flex-1" disabled={!pasos[paso].ok || enviando} onClick={() => (ultimo ? guardar() : setPaso(paso + 1))}>
            {enviando ? 'Guardando…' : ultimo ? (edicion ? 'Guardar cambios' : '¡Entrar a la misión!') : 'Siguiente'}
          </button>
        </div>
        {edicion && <button className="btn btn-ghost mt-3 w-full" onClick={onListo}>Cancelar</button>}
        <Marca pie />
      </div>
    </div>
  )
}
