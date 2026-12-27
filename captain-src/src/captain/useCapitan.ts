import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { esMuestra } from '../lib/muestra'
import type { EstadoCapitan } from '../lib/types'

/** Mantiene el estado de la mesa al día: carga inicial, refresco periódico, y al volver la conexión
 *  o la pestaña. Si falla, conserva el último estado bueno (la fiesta no se detiene por una mala señal). */
export function useCapitan(sesion: string | null, alCaer: () => void) {
  const [est, setEst] = useState<EstadoCapitan | null>(null)
  const [fallo, setFallo] = useState(false)
  const [cargando, setCargando] = useState(Boolean(sesion))
  const offset = useRef(0)            // diferencia entre el reloj del servidor y el del teléfono
  const fallos = useRef(0)
  const enVuelo = useRef(false)

  const refrescar = useCallback(async () => {
    if (!sesion || enVuelo.current) return
    enVuelo.current = true
    const r = await api.estado(sesion)
    enVuelo.current = false
    if (r.ok) {
      fallos.current = 0; setFallo(false); setEst(r); setCargando(false)
      offset.current = new Date(r.ahora).getTime() - Date.now()
    } else if (r.error === 'sesion_invalida') { setCargando(false); alCaer() }
    else { fallos.current++; setFallo(true); setCargando(false) }
  }, [sesion, alCaer])

  useEffect(() => {
    if (!sesion) return
    refrescar()
    let t: number
    const ciclo = () => {
      // 15 s con buena señal; si falla, espera más (hasta 60 s) para no gastar batería ni saturar
      const ms = esMuestra() ? 4000 : Math.min(60000, 15000 * 2 ** Math.min(fallos.current, 2))
      t = window.setTimeout(async () => { if (document.visibilityState === 'visible') await refrescar(); ciclo() }, ms)
    }
    ciclo()
    const ver = () => document.visibilityState === 'visible' && refrescar()
    document.addEventListener('visibilitychange', ver); addEventListener('online', ver); addEventListener('focus', ver)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', ver); removeEventListener('online', ver); removeEventListener('focus', ver) }
  }, [sesion, refrescar])

  /** Hora del servidor (para cuentas regresivas que no dependan del reloj del teléfono). */
  const ahora = useCallback(() => Date.now() + offset.current, [])
  return { est, fallo, cargando, refrescar, ahora }
}
