import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../lib/config'

export const supa = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

const ERRORES: Record<string, string> = {
  sin_permiso: 'No tenés permiso para hacer esto.',
  sin_sesion: 'Tu sesión venció. Ingresá de nuevo.',
  transicion_no_permitida: 'Ese cambio de estado no está permitido desde el estado actual.',
  hay_pendientes: 'Hay misiones pendientes de aprobación.',
  ya_revisado: 'Ese envío ya fue revisado.',
  falta_motivo: 'Escribí el motivo.',
  monto_invalido: 'El monto no es válido (de 1 a 5000, positivo o negativo).',
  mesa_inexistente: 'Esa mesa no existe.',
  usuario_inexistente: 'No hay ninguna cuenta con ese email. Primero hay que crearla en Supabase (Authentication → Users).',
  rol_invalido: 'Ese rol no es válido.',
  evento_cerrado: 'El evento está cerrado.',
}
export const textoError = (m?: string) => {
  if (!m) return 'Algo falló.'
  const k = Object.keys(ERRORES).find((x) => m.includes(x))
  if (k) return ERRORES[k]
  if (/duplicate key|unique/i.test(m)) return 'Ya existe uno con ese nombre o dirección.'
  if (/violates check/i.test(m)) return 'Hay un dato fuera de lo permitido. Revisá los campos.'
  return m
}

/** Llama una función de la base. Lanza un Error con mensaje en castellano si falla. */
export async function llamar<T = any>(nombre: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supa.rpc(nombre, args)
  if (error) throw new Error(textoError(error.message))
  return data as T
}
export function ok<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(textoError(r.error.message))
  return r.data as T
}
