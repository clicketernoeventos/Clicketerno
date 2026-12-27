import { useEffect, useState } from 'react'

/** Ruteo por "#/..." : funciona en cualquier hosting estático sin reglas de reescritura,
 *  y lo que va después del # (el token del QR) nunca viaja al servidor ni a los registros. */
export function useRuta(): string[] {
  const leer = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [ruta, setRuta] = useState<string[]>(leer)
  useEffect(() => {
    const f = () => setRuta(leer())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return ruta
}
export const ir = (...p: string[]) => { location.hash = '#/' + p.map(encodeURIComponent).join('/') }
/** Cambia la dirección visible sin recargar ni crear historial (para sacar el token). */
export const reemplazar = (hash: string) => history.replaceState(null, '', location.pathname + location.search + hash)
