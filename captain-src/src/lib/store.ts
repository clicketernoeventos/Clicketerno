/** localStorage SOLO para preferencias y para recordar la sesión temporal.
 *  La verdad vive siempre en la base de datos. */
const get = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const set = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sin espacio / modo privado */ } }
const del = (k: string) => { try { localStorage.removeItem(k) } catch { /* nada */ } }

export const sesionKey = (slug: string, mesa: number | string) => `cx.s.${slug}.${mesa}`
export const guardarSesion = (slug: string, mesa: number | string, s: string) => set(sesionKey(slug, mesa), s)
export const leerSesion = (slug: string, mesa: number | string) => get(sesionKey(slug, mesa))
export const borrarSesion = (slug: string, mesa: number | string) => del(sesionKey(slug, mesa))

/** Borradores de formularios (se conservan si se corta la conexión o se cierra la pestaña). */
export const borrador = {
  leer: (k: string) => get('cx.d.' + k) ?? '',
  guardar: (k: string, v: string) => (v ? set('cx.d.' + k, v) : del('cx.d.' + k)),
  borrar: (k: string) => del('cx.d.' + k),
}
/** La clave de un envío se conserva hasta que el servidor confirma: un reintento nunca duplica. */
export const claveEnvio = (mision: string): string => {
  const k = 'cx.i.' + mision
  let v = get(k)
  if (!v) { v = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)); set(k, v) }
  return v
}
export const soltarClaveEnvio = (mision: string) => del('cx.i.' + mision)
export const avisosVistos = {
  leer: (slug: string, mesa: number) => Number(get(`cx.v.${slug}.${mesa}`) ?? 0),
  guardar: (slug: string, mesa: number, t: number) => set(`cx.v.${slug}.${mesa}`, String(t)),
}
