export type Estado = 'bloqueada' | 'disponible' | 'en_progreso' | 'enviada' | 'pendiente_aprobacion' | 'completada' | 'rechazada' | 'expirada'
export type Tipo = 'confirmacion' | 'foto' | 'video' | 'texto' | 'opcion' | 'numero' | 'codigo' | 'qr' | 'animador' | 'quiz' | 'ruleta' | 'memotest'

export interface Mision {
  id: string; titulo: string; descripcion: string | null; icono: string; categoria: string
  dificultad: 'facil' | 'media' | 'dificil'; puntos: number; tipo: Tipo; requiere_aprobacion: boolean
  estado: Estado; desbloquea: string | null; vence: string | null; limite_seg: number | null; limite_hasta: string | null
  intentos: number; max_intentos: number; ajustes: { opciones?: string[]; pregunta?: string; pista?: string; placeholder?: string; unidad?: string
    preguntas?: { p: string; o: string[]; ok: number }[]; retos?: string[] }
  motivo: string | null
}
export interface Aviso { id: string; titulo: string; mensaje: string | null; tipo: string; fecha: string }
export interface FilaRanking { mesa: number; equipo: string; avatar: string | null; color: string | null; puntos: number; misiones: number; pos: number; variacion: number; es_mia: boolean }
export interface Tema {
  id: string; reveal: 'sobre' | 'caja' | 'credencial' | 'tarjeta'
  colores: Record<string, string>; fuentes: Record<string, string>; animacion: Record<string, unknown>; fondo: Record<string, unknown>
}
export interface EstadoCapitan {
  ok: true; ahora: string
  evento: {
    slug: string; nombre: string; homenajeado: string | null; tipo: string; estado: string; fecha: string | null
    modalidades: string[]; campos_equipo: { nombre?: boolean; avatar?: boolean; color?: boolean; grito?: boolean; foto?: boolean }
    textos: Record<string, string>; tema: Tema; funciones: Record<string, boolean>
  }
  equipo: { mesa: number; nombre_mesa: string | null; capitan: string | null; nombre: string | null; avatar: string | null; color: string | null; grito: string | null; estado: string; aceptada: boolean }
  puntos: number; completadas: number
  nivel: { nombre: string; min: number; siguiente: string | null; siguiente_min: number | null }
  ranking: { visible: boolean; posicion: number | null; total: number | null; filas: FilaRanking[] }
  misiones: Mision[]; avisos: Aviso[]
  cofres?: number   // cofres sorpresa por abrir (por ahora, solo en la muestra)
}
export type Err = { ok: false; error: string; [k: string]: unknown }
