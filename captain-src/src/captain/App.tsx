import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, msg } from '../lib/api'
import { CONFIGURADO } from '../lib/config'
import { reemplazar } from '../lib/router'
import { borrarSesion, guardarSesion, leerSesion } from '../lib/store'
import { BannerRed, Cargando, Pantalla, useEnLinea } from '../ui/bits'
import { Bienvenida } from './Bienvenida'
import { ArmarEquipo } from './Equipo'
import { Reveal } from './Reveal'
import { Final, Tablero } from './Tablero'
import { aplicarTema } from './tema'
import { useCapitan } from './useCapitan'

/** Entrada del capitán: #/<evento>/m/<mesa>/<token>  →  se canjea, se limpia la dirección y se sigue. */
export function CapitanApp({ slug, mesa, token }: { slug: string; mesa: string; token?: string }) {
  const [sesion, setSesion] = useState<string | null>(() => (token ? null : leerSesion(slug, mesa)))
  const [error, setError] = useState<string | null>(null)
  const [canjeando, setCanjeando] = useState(Boolean(token))
  const enLinea = useEnLinea()
  const hecho = useRef(false)

  // 1. canjear el QR por una sesión del servidor (una sola vez, aunque React lo monte dos veces)
  useEffect(() => {
    if (!token || hecho.current) return
    hecho.current = true
    ;(async () => {
      const n = Number(mesa)
      if (!Number.isInteger(n)) { setError('enlace_invalido'); setCanjeando(false); return }
      const r = await api.canjear(slug, n, token)
      if (r.ok) { guardarSesion(slug, mesa, r.sesion); setSesion(r.sesion); reemplazar(`#/${slug}/m/${mesa}`) }   // el token sale de la barra
      else setError(r.error)
      setCanjeando(false)
    })()
  }, [slug, mesa, token])

  const caer = useCallback(() => { borrarSesion(slug, mesa); setSesion(null); setError('sesion_invalida') }, [slug, mesa])
  const { est, fallo, cargando, refrescar, ahora } = useCapitan(sesion, caer)
  const [fase, setFase] = useState<'reveal' | 'bienvenida'>('reveal')
  const [editando, setEditando] = useState(false)

  useEffect(() => { aplicarTema(est?.evento.tema) }, [est?.evento.tema?.id])  // eslint-disable-line
  useEffect(() => { if (est) document.title = `${est.evento.nombre} · Captain Experience` }, [est?.evento.nombre])  // eslint-disable-line

  if (!CONFIGURADO) return <Pantalla titulo="Falta configurar" texto="Esta instalación todavía no tiene conectada su base de datos." icono="key" />
  if (canjeando || (sesion && cargando && !est)) return <Cargando texto="Preparando tu misión…" />
  if (!sesion || error) {
    const e = error ?? 'sesion_invalida'
    return <Pantalla titulo={e === 'red' ? 'Sin conexión' : 'No pudimos abrir tu misión'} texto={e === 'sesion_invalida' && !token ? 'Escaneá de nuevo el código QR que está en tu mesa para volver a entrar.' : msg(e)} icono={e === 'red' ? 'wifi' : 'lock'}>
      {e === 'red' && <button className="btn btn-primary" onClick={() => location.reload()}>Reintentar</button>}
    </Pantalla>
  }
  if (!est) return <Pantalla titulo="No pudimos cargar tu equipo" texto={msg('red')} icono="wifi"><button className="btn btn-primary" onClick={() => refrescar()}>Reintentar</button></Pantalla>

  let vista: React.ReactNode
  if (est.evento.estado === 'finalizado' && est.equipo.aceptada) vista = <Final est={est} />
  else if (!est.equipo.aceptada) {
    vista = fase === 'reveal'
      ? <Reveal key="reveal" variante={est.evento.tema.reveal ?? 'sobre'} evento={est.evento.nombre} onDone={() => setFase('bienvenida')} />
      : <Bienvenida key="bien" est={est} sesion={sesion} onAceptada={() => refrescar()} />
  } else if (est.equipo.estado !== 'activo' || editando) {
    vista = <ArmarEquipo key="equipo" est={est} sesion={sesion} edicion={editando} onListo={async () => { await refrescar(); setEditando(false) }} />
  } else {
    vista = <Tablero key="tablero" est={est} sesion={sesion} ahora={ahora} refrescar={refrescar} onEditarEquipo={() => setEditando(true)} onSalir={caer} />
  }
  return (
    <>
      <BannerRed enLinea={enLinea} fallo={fallo} />
      <AnimatePresence mode="wait">
        <motion.div key={vista && (vista as { key?: string }).key} initial={{ opacity: 0, filter: 'blur(8px)' }} animate={{ opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }} exit={{ opacity: 0, filter: 'blur(8px)' }} transition={{ duration: .45 }}>
          {vista}
        </motion.div>
      </AnimatePresence>
    </>
  )
}
