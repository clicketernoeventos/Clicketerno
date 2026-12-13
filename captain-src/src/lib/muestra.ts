/** MODO MUESTRA (#/muestra): la experiencia completa del capitán sin base de datos.
 *  Una fiesta de XV de ejemplo, mesas rivales que suman puntos solas, avisos del animador
 *  y aprobaciones automáticas. Todo vive en este teléfono y se reinicia al abrir el link. */
import type { Aviso, EstadoCapitan, FilaRanking, Mision, Tema } from './types'

export const esMuestra = () => /^#\/muestra(\/|$)/.test(location.hash)
export const WHATSAPP = 'https://wa.me/5493412506451?text=' + encodeURIComponent('¡Hola! Vi la muestra de Captain Experience y la quiero para mi fiesta.')

const K = 'cx.muestra'
const MESA = 7
const HOMENAJEADA = 'Lola'

const TEMA: Tema = {
  id: 'muestra-xv', reveal: 'sobre',
  colores: { fondo: '#14090f', superficie: '#221320', texto: '#fbeef4', tenue: '#bf9fb2', primario: '#f0a8c4', acento: '#f6d7a7', sobre_primario: '#2a0d1c' },
  fuentes: { titulos: 'Poppins', texto: 'Poppins' }, animacion: { intensidad: 1.1 }, fondo: {},
}

interface Base { id: string; titulo: string; descripcion: string; icono: string; categoria: string; dificultad: Mision['dificultad']; puntos: number; tipo: Mision['tipo']; aprobacion?: boolean; ajustes?: Mision['ajustes']; relampago?: boolean; limite?: number }
const MISIONES: Base[] = [
  { id: 'trivia', titulo: `Trivia: ¿cuánto conocés a ${HOMENAJEADA}?`, icono: 'puzzle', categoria: 'Juegos', dificultad: 'media', puntos: 250, tipo: 'quiz',
    descripcion: `Cinco preguntas, quince segundos cada una. Cada acierto suma 40 puntos y si tu mesa las acierta todas, se lleva 50 de regalo.`,
    ajustes: { pista: 'En la muestra las preguntas son de ejemplo: en tu fiesta las escribimos con vos.', preguntas: [
      { p: '¿Cuál es el plan perfecto de Lola?', o: ['Peli y pochoclos', 'Bailar hasta que prendan las luces', 'Dormir hasta el mediodía', 'Las tres, en ese orden'], ok: 3 },
      { p: '¿Qué no falta nunca en su mochila?', o: ['Los auriculares', 'Un cargador', 'Algo dulce', 'Las llaves (ojalá)'], ok: 0 },
      { p: '¿Qué va a pasar a las 3 de la mañana?', o: ['Se va a dormir', 'Sigue en la pista', 'Pide otro tema', 'Las dos últimas'], ok: 3 },
      { p: '¿Qué emoji manda más por WhatsApp?', o: ['😂', '🥹', '💅', '✨'], ok: 0 },
      { p: '¿Con qué tema entra al salón?', o: ['Uno de Taylor Swift', 'Un reggaetón', 'Uno que eligió su papá', 'Sorpresa hasta el final'], ok: 3 },
    ] } },
  { id: 'ruleta', titulo: 'La ruleta de retos', icono: 'target', categoria: 'Juegos', dificultad: 'facil', puntos: 120, tipo: 'ruleta', aprobacion: true,
    descripcion: 'Girá la ruleta y cumplí el reto que toque con toda la mesa. El animador lo ve y suma los puntos.',
    ajustes: { retos: ['Trencito de toda la mesa hasta la pista', 'Brindis con la mesa de al lado', `Un corazón gigante con las manos para ${HOMENAJEADA}`, 'Cantar a coro el estribillo que suena',
      'Sacar a bailar a alguien de otra mesa', 'Una ola con toda la mesa', 'Inventar un pasito y enseñárselo al DJ', `Foto imitando una pose de ${HOMENAJEADA}`] } },
  { id: 'memotest', titulo: 'Memotest de la fiesta', icono: 'sparkles', categoria: 'Juegos', dificultad: 'media', puntos: 150, tipo: 'memotest',
    descripcion: 'Encontrá las seis parejas lo más rápido posible. Cuantos menos movimientos, más puntos.' },
  { id: 'selfie', titulo: `Selfie con ${HOMENAJEADA}`, icono: 'camera', categoria: 'Fotos', dificultad: 'facil', puntos: 150, tipo: 'foto', aprobacion: true,
    descripcion: `Toda la mesa en una foto con la quinceañera. Si el animador la aprueba, puede salir en la pantalla gigante.` },
  { id: 'deseo', titulo: `Un deseo para ${HOMENAJEADA}`, icono: 'heart', categoria: 'Emoción', dificultad: 'facil', puntos: 80, tipo: 'texto',
    descripcion: 'Escribile algo lindo en nombre de la mesa. Todos los mensajes le llegan en un libro de recuerdos.', ajustes: { placeholder: `Lola, te deseamos…` } },
  { id: 'palabra', titulo: 'La palabra secreta del DJ', icono: 'key', categoria: 'Desafíos', dificultad: 'media', puntos: 100, tipo: 'codigo',
    descripcion: 'En algún momento de la noche el DJ dice una palabra secreta por el micrófono. La primera mesa en escribirla gana.',
    ajustes: { pista: 'En la muestra la palabra es VALS.' } },
  { id: 'video', titulo: 'Videoclip de 15 segundos', icono: 'video', categoria: 'Videos', dificultad: 'media', puntos: 150, tipo: 'video', aprobacion: true,
    descripcion: 'Grabá a tu mesa haciendo la coreo del tema que está sonando. Los mejores van a la pantalla.' },
  { id: 'relampago', titulo: 'Misión relámpago: todos a la pista', icono: 'bolt', categoria: 'Relámpago', dificultad: 'dificil', puntos: 200, tipo: 'animador', aprobacion: true, relampago: true, limite: 180,
    descripcion: 'La mesa completa tiene que estar bailando en la pista antes de que termine el tiempo. Tocá el botón cuando estén todos.' },
]

const RIVALES: [number, string, string, string, number, number, number][] = [
  // mesa, equipo, emblema, color, puntos iniciales, cada cuántos segundos suman, tope
  [1, 'Las Imparables', 'star', '#ec4899', 120, 23, 1050],
  [2, 'Los Primos', 'rocket', '#3b82f6', 90, 29, 820],
  [3, 'Mesa de la Abuela', 'heart', '#e11d48', 60, 41, 560],
  [4, 'Los del Colegio', 'bolt', '#facc15', 150, 19, 990],
  [5, 'Team Lola', 'crown', '#a855f7', 100, 26, 900],
  [6, 'Los Tíos Rockeros', 'flame', '#f97316', 40, 37, 640],
  [8, 'Las Divinas', 'diamond', '#14b8a6', 80, 31, 760],
  [9, 'Los Amigos del Club', 'shield', '#22c55e', 30, 45, 480],
]

interface Estado {
  t0: number; aceptada: boolean; equipo: { capitan: string | null; nombre: string | null; avatar: string | null; color: string | null; grito: string | null; activo: boolean }
  equipoEn: number | null
  misiones: Record<string, { estado: Mision['estado']; intentos: number; aprobarEn?: number; limiteHasta?: string | null; puntos?: number }>
  puntos: number; avisos: Aviso[]; final: boolean; ultimasPos: Record<number, number>; cofresAbiertos?: number
}

const nuevo = (): Estado => ({
  t0: Date.now(), aceptada: false, equipo: { capitan: null, nombre: null, avatar: null, color: null, grito: null, activo: false }, equipoEn: null,
  misiones: Object.fromEntries(MISIONES.map((m) => [m.id, { estado: m.relampago ? 'bloqueada' : 'disponible', intentos: 0 }])),
  puntos: 0, avisos: [], final: false, ultimasPos: {},
})
const leer = (): Estado | null => { try { return JSON.parse(sessionStorage.getItem(K) ?? 'null') } catch { return null } }
const guardar = (e: Estado) => { try { sessionStorage.setItem(K, JSON.stringify(e)) } catch { /* modo privado */ } }
export const reiniciarMuestra = () => { try { sessionStorage.removeItem(K) } catch { /* nada */ } }

let seq = 0
const aviso = (e: Estado, titulo: string, mensaje: string | null, tipo = 'info') =>
  e.avisos.unshift({ id: `a${Date.now()}${seq++}`, titulo, mensaje, tipo, fecha: new Date().toISOString() })

const ptsRival = (r: (typeof RIVALES)[number], e: Estado) => {
  if (!e.equipoEn) return r[4]
  const s = (Date.now() - e.equipoEn) / 1000
  return Math.min(r[6], r[4] + Math.floor(s / r[5]) * 50)
}

/** Lo que pasa solo con el tiempo: aprobaciones del animador, la misión relámpago, los rivales. */
function avanzar(e: Estado) {
  const ahora = Date.now()
  for (const m of MISIONES) {
    const x = e.misiones[m.id]
    if (x.estado === 'pendiente_aprobacion' && x.aprobarEn && ahora >= x.aprobarEn) {
      x.estado = 'completada'; e.puntos += m.puntos
      aviso(e, `¡El animador aprobó «${m.titulo}»!`, `+${m.puntos} puntos para tu mesa.`, 'puntos')
    }
    if (x.estado === 'en_progreso' && x.limiteHasta && ahora > new Date(x.limiteHasta).getTime()) x.estado = 'expirada'
  }
  const rel = e.misiones.relampago
  if (e.equipoEn && rel.estado === 'bloqueada' && ahora - e.equipoEn > 45000) {
    rel.estado = 'disponible'
    aviso(e, '⚡ ¡Misión relámpago!', 'Todos a la pista: tienen 3 minutos. Está en Misiones.', 'alerta')
  }
}

function ranking(e: Estado): EstadoCapitan['ranking'] {
  const filas = [
    ...RIVALES.map((r) => ({ mesa: r[0], equipo: r[1], avatar: r[2], color: r[3], puntos: ptsRival(r, e), misiones: Math.floor(ptsRival(r, e) / 120) })),
    { mesa: MESA, equipo: e.equipo.nombre ?? `Mesa ${MESA}`, avatar: e.equipo.avatar, color: e.equipo.color, puntos: e.puntos, misiones: Object.values(e.misiones).filter((m) => m.estado === 'completada').length },
  ].sort((a, b) => b.puntos - a.puntos || a.mesa - b.mesa)
  const res: FilaRanking[] = filas.map((f, i) => ({ ...f, pos: i + 1, variacion: (e.ultimasPos[f.mesa] ?? i + 1) - (i + 1), es_mia: f.mesa === MESA }))
  const mia = res.find((f) => f.es_mia)!
  const antes = e.ultimasPos[MESA]
  if (antes && mia.pos < antes && e.equipo.activo) {
    const pasada = res[mia.pos]   // la que quedó justo abajo
    aviso(e, mia.pos === 1 ? '🏆 ¡Tu mesa está primera!' : `¡Subieron al puesto ${mia.pos}!`, pasada ? `Pasaron a ${pasada.equipo}.` : null, mia.pos === 1 ? 'premio' : 'info')
  }
  e.ultimasPos = Object.fromEntries(res.map((f) => [f.mesa, f.pos]))
  return { visible: true, posicion: mia.pos, total: res.length, filas: res }
}

const NIVELES = [{ nombre: 'Recluta', min: 0 }, { nombre: 'Capitán', min: 300 }, { nombre: 'Capitán de élite', min: 700 }, { nombre: 'Leyenda de la fiesta', min: 1200 }]

function estado(e: Estado): EstadoCapitan {
  avanzar(e)
  const r = ranking(e)
  const i = NIVELES.filter((n) => e.puntos >= n.min).length - 1, sig = NIVELES[i + 1]
  const misiones: Mision[] = MISIONES.map((m) => {
    const x = e.misiones[m.id]
    return {
      id: m.id, titulo: m.titulo, descripcion: m.descripcion, icono: m.icono, categoria: m.categoria, dificultad: m.dificultad, puntos: m.puntos, tipo: m.tipo,
      requiere_aprobacion: !!m.aprobacion, estado: x.estado, desbloquea: m.relampago ? 'pronto' : null, vence: null, limite_seg: m.limite ?? null,
      limite_hasta: x.limiteHasta ?? null, intentos: x.intentos, max_intentos: m.tipo === 'codigo' ? 3 : 1, ajustes: m.ajustes ?? {}, motivo: null,
    }
  })
  guardar(e)
  return {
    ok: true, ahora: new Date().toISOString(),
    evento: {
      slug: 'muestra', nombre: `Los XV de ${HOMENAJEADA}`, homenajeado: HOMENAJEADA, tipo: 'xv', estado: e.final ? 'finalizado' : 'activo', fecha: null,
      modalidades: [], campos_equipo: { nombre: true, avatar: true, color: true, grito: true },
      textos: { mision: `Esta noche tu mesa compite por ser la más divertida de los XV de ${HOMENAJEADA}. Juegos, fotos y desafíos: vos guiás al equipo.` },
      tema: TEMA, funciones: { ranking: true },
    },
    equipo: { mesa: MESA, nombre_mesa: null, ...e.equipo, estado: e.equipo.activo ? 'activo' : 'pendiente', aceptada: e.aceptada },
    puntos: e.puntos, completadas: misiones.filter((m) => m.estado === 'completada').length,
    nivel: { nombre: NIVELES[i].nombre, min: NIVELES[i].min, siguiente: sig?.nombre ?? null, siguiente_min: sig?.min ?? null },
    ranking: r, misiones, avisos: e.avisos,
    cofres: Math.max(0, Math.floor(misiones.filter((m) => m.estado === 'completada').length / 2) - (e.cofresAbiertos ?? 0)),
  }
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))
type R = { ok: true; [k: string]: unknown } | { ok: false; error: string }

/** Responde lo mismo que respondería la base, con una pequeña demora para que se sienta real. */
export async function simular(nombre: string, a: Record<string, unknown>): Promise<R> {
  await espera(nombre === 'cx_estado' ? 120 : 450)
  if (nombre === 'cx_canjear') { reiniciarMuestra(); try { sessionStorage.removeItem('cx.l.muestra.7') } catch { /* nada */ } guardar(nuevo()); return { ok: true, sesion: 'muestra' } }
  const e = leer() ?? nuevo()
  const fin = <T extends R>(x: T) => { guardar(e); return x }
  switch (nombre) {
    case 'cx_estado': return estado(e) as unknown as R
    case 'cx_aceptar': e.aceptada = true; return fin({ ok: true })
    case 'cx_guardar_equipo': {
      const nom = String(a.p_nombre ?? '').trim(), cap = String(a.p_capitan ?? '').trim()
      if (cap.length < 2) return { ok: false, error: 'falta_nombre_capitan' }
      if (nom.length < 2) return { ok: false, error: 'falta_nombre_equipo' }
      if (RIVALES.some((r) => r[1].toLowerCase() === nom.toLowerCase())) return { ok: false, error: 'nombre_en_uso' }
      const primera = !e.equipo.activo
      e.equipo = { capitan: cap, nombre: nom, avatar: String(a.p_avatar), color: String(a.p_color), grito: String(a.p_grito ?? '').trim() || null, activo: true }
      if (primera) { e.equipoEn = Date.now(); aviso(e, `¡Bienvenidos, ${nom}!`, 'Arrancó la competencia: ya pueden jugar las misiones.', 'info') }
      return fin({ ok: true })
    }
    case 'cx_iniciar_mision': {
      const x = e.misiones[String(a.p_mision)], m = MISIONES.find((y) => y.id === a.p_mision)
      if (!x || !m?.limite) return { ok: false, error: 'mision_inexistente' }
      if (!x.limiteHasta) { x.limiteHasta = new Date(Date.now() + m.limite * 1000).toISOString(); x.estado = 'en_progreso' }
      return fin({ ok: true, limite_hasta: x.limiteHasta, ahora: new Date().toISOString() })
    }
    case 'cx_pedir_subida': return { ok: true, media_id: 'muestra-' + Date.now(), ruta: '', ya_subido: true }
    case 'cx_confirmar_subida': return { ok: true }
    case 'cx_enviar': {
      const m = MISIONES.find((y) => y.id === a.p_mision), x = m && e.misiones[m.id]
      if (!m || !x) return { ok: false, error: 'mision_inexistente' }
      if (x.estado === 'completada') return { ok: false, error: 'mision_completada' }
      if (x.estado === 'pendiente_aprobacion') return { ok: false, error: 'mision_pendiente_aprobacion' }
      if (x.estado === 'bloqueada') return { ok: false, error: 'mision_bloqueada' }
      if (x.estado === 'expirada') return { ok: false, error: 'tiempo_agotado' }
      const r = (a.p_respuesta ?? {}) as Record<string, unknown>
      const max = m.tipo === 'codigo' ? 3 : 1
      x.intentos++
      let pts = m.puntos, ok = true
      if (m.tipo === 'quiz') { const n = Math.max(0, Math.min(5, Number(r.aciertos) || 0)); pts = n * 40 + (n === 5 ? 50 : 0); ok = true }
      if (m.tipo === 'memotest') { const mov = Number(r.movimientos) || 99; pts = Math.max(60, Math.min(150, 150 - Math.max(0, mov - 6) * 8)) }
      if (m.tipo === 'codigo') ok = String(r.codigo ?? '').trim().toLowerCase() === 'vals'
      if (!ok) { if (x.intentos >= max) x.estado = 'expirada'; return fin({ ok: true, estado: 'rechazada', puntos: 0, intentos: x.intentos, max_intentos: max }) }
      if (m.aprobacion) {
        x.estado = 'pendiente_aprobacion'; x.aprobarEn = Date.now() + 7000
        return fin({ ok: true, estado: 'pendiente_aprobacion', puntos: 0, intentos: x.intentos, max_intentos: max })
      }
      x.estado = 'completada'; x.puntos = pts; e.puntos += pts
      return fin({ ok: true, estado: 'completada', puntos: pts, intentos: x.intentos, max_intentos: max })
    }
    case 'cx_abrir_cofre': {
      const hechas = Object.values(e.misiones).filter((m) => m.estado === 'completada').length
      if (Math.floor(hechas / 2) - (e.cofresAbiertos ?? 0) <= 0) return { ok: false, error: 'sin_cofres' }
      e.cofresAbiertos = (e.cofresAbiertos ?? 0) + 1
      const premios = [30, 50, 50, 75, 75, 100, 150]
      const pts = premios[Math.floor(Math.random() * premios.length)]
      e.puntos += pts
      return fin({ ok: true, puntos: pts })
    }
    case 'cx_muestra_final': e.final = !e.final; return fin({ ok: true })
  }
  return { ok: false, error: 'servidor' }
}
