import { SUPABASE_KEY, SUPABASE_URL } from './config'
import { esMuestra, simular } from './muestra'
import type { Err, EstadoCapitan } from './types'

/** Mensajes en castellano para cada código que devuelve el servidor. */
export const MENSAJES: Record<string, string> = {
  red: 'No hay conexión. Reintentamos solos.',
  servidor: 'Algo falló de nuestro lado. Probá de nuevo en un momento.',
  enlace_invalido: 'Este enlace no es válido o ya fue reemplazado. Pedile al organizador un código nuevo.',
  evento_no_disponible: 'Este evento todavía no está abierto.',
  sesion_invalida: 'Tu sesión venció. Volvé a escanear el código QR de tu mesa.',
  demasiados_intentos: 'Demasiados intentos seguidos. Esperá unos minutos.',
  evento_pausado: 'Los juegos están en pausa. Esperá a que el animador los reanude.',
  evento_cerrado: 'El evento ya cerró: no se aceptan más envíos.',
  falta_aceptar: 'Primero hay que aceptar la misión de capitán.',
  falta_nombre_capitan: 'Escribí tu nombre.',
  falta_nombre_equipo: 'Elegí un nombre para tu equipo.',
  nombre_en_uso: 'Otro equipo ya eligió ese nombre. Probá con otro.',
  color_invalido: 'Ese color no es válido.',
  avatar_invalido: 'Ese emblema no es válido.',
  mision_inexistente: 'Esa misión no está disponible para tu mesa.',
  mision_bloqueada: 'Esa misión todavía está bloqueada.',
  mision_expirada: 'Esa misión ya venció.',
  mision_completada: 'Esa misión ya está completa.',
  mision_pendiente_aprobacion: 'Ya enviaste esa misión: el animador la está revisando.',
  mision_no_disponible: 'Esa misión no está disponible ahora.',
  sin_intentos: 'Ya usaste todos los intentos de esta misión.',
  tiempo_agotado: 'Se terminó el tiempo de esta misión.',
  respuesta_invalida: 'Revisá la respuesta: no tiene el formato esperado.',
  falta_clave_envio: 'No se pudo preparar el envío. Actualizá la página.',
  falta_consentimiento: 'Para subir contenido tenés que aceptar el consentimiento.',
  funcion_no_incluida: 'Esta función no está incluida en tu paquete.',
  formato_no_permitido: 'Ese tipo de archivo no está permitido.',
  archivo_muy_grande: 'El archivo es demasiado pesado.',
  archivo_invalido: 'Hay un archivo que no se pudo validar. Volvé a subirlo.',
  archivo_no_llego: 'El archivo no terminó de subirse. Reintentá.',
  demasiados_archivos: 'Llegaste al máximo de archivos para esta misión.',
}
export const msg = (c: string) => MENSAJES[c] ?? 'Ocurrió un error inesperado.'

/** Llamada a una función de la base. Nunca lanza: devuelve {ok:false,error}. */
export async function rpc<T = Record<string, unknown>>(nombre: string, args: Record<string, unknown>, intentos = 2): Promise<(T & { ok: true }) | Err> {
  if (esMuestra()) return simular(nombre, args) as Promise<(T & { ok: true }) | Err>
  for (let i = 0; ; i++) {
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 20000)
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nombre}`, {
        method: 'POST', signal: ctrl.signal, cache: 'no-store',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, ...(SUPABASE_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${SUPABASE_KEY}` }) },
        body: JSON.stringify(args),
      })
      clearTimeout(t)
      if (r.status >= 500 && i < intentos) { await pausa(600 * 2 ** i); continue }
      if (r.status === 429) return { ok: false, error: 'demasiados_intentos' }
      if (!r.ok) return { ok: false, error: 'servidor' }
      return (await r.json()) as (T & { ok: true }) | Err
    } catch {
      if (i < intentos) { await pausa(600 * 2 ** i); continue }
      return { ok: false, error: 'red' }
    }
  }
}
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms))

// ── las funciones del capitán ──
export const api = {
  canjear: (slug: string, mesa: number, token: string) =>
    rpc<{ sesion: string }>('cx_canjear', { p_slug: slug, p_mesa: mesa, p_token: token, p_dispositivo: navigator.userAgent.slice(0, 180) }),
  estado: (s: string) => rpc<Omit<EstadoCapitan, 'ok'>>('cx_estado', { p_sesion: s }) as Promise<EstadoCapitan | Err>,
  aceptar: (s: string) => rpc('cx_aceptar', { p_sesion: s }),
  guardarEquipo: (s: string, capitan: string, nombre: string, avatar: string, color: string, grito: string) =>
    rpc('cx_guardar_equipo', { p_sesion: s, p_capitan: capitan, p_nombre: nombre, p_avatar: avatar, p_color: color, p_grito: grito }),
  iniciar: (s: string, mision: string) => rpc<{ limite_hasta: string | null; ahora: string }>('cx_iniciar_mision', { p_sesion: s, p_mision: mision }),
  enviar: (s: string, mision: string, respuesta: Record<string, unknown>, idem: string) =>
    rpc<{ estado: string; puntos: number; intentos: number; max_intentos: number; repetido?: boolean }>('cx_enviar',
      { p_sesion: s, p_mision: mision, p_respuesta: respuesta, p_idem: idem }, 3),
  pedirSubida: (s: string, mision: string, mime: string, bytes: number, hash: string) =>
    rpc<{ media_id: string; ruta: string; ya_subido: boolean }>('cx_pedir_subida',
      { p_sesion: s, p_mision: mision, p_mime: mime, p_bytes: bytes, p_hash: hash, p_consentimiento: true }),
  confirmarSubida: (s: string, media: string) => rpc('cx_confirmar_subida', { p_sesion: s, p_media: media }, 3),
}
