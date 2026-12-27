import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api, msg } from '../lib/api'
import { confeti, sonar, vibrar } from '../lib/fx'
import { comprimirFoto, detectarTipo, duracionVideo, sha256, subirArchivo } from '../lib/media'
import { borrador, claveEnvio, soltarClaveEnvio } from '../lib/store'
import type { Mision } from '../lib/types'
import { Icon } from '../ui/Icon'
import { Progreso, useToast } from '../ui/bits'
import { Memotest, Ruleta, Trivia } from './Juegos'

export const ETIQUETA: Record<string, { t: string; c: string }> = {
  bloqueada: { t: 'Bloqueada', c: 'bg-surface2 text-muted' },
  disponible: { t: 'Disponible', c: 'bg-primary/20 text-primary' },
  en_progreso: { t: 'En progreso', c: 'bg-sky-500/20 text-sky-300' },
  enviada: { t: 'Enviada', c: 'bg-sky-500/20 text-sky-300' },
  pendiente_aprobacion: { t: 'En revisión', c: 'bg-amber-500/20 text-amber-300' },
  completada: { t: 'Completada', c: 'bg-emerald-500/20 text-emerald-300' },
  rechazada: { t: 'Rechazada', c: 'bg-red-500/20 text-red-300' },
  expirada: { t: 'Vencida', c: 'bg-surface2 text-muted' },
}
export const DIF = { facil: 'Fácil', media: 'Intermedia', dificil: 'Difícil' }

export function Etiqueta({ estado }: { estado: string }) {
  const e = ETIQUETA[estado] ?? ETIQUETA.disponible
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${e.c}`}>{e.t}</span>
}

/** Cuenta regresiva basada en la hora del SERVIDOR (no la del teléfono). */
export function useRestante(hasta: string | null, ahora: () => number) {
  const [, tic] = useState(0)
  useEffect(() => { if (!hasta) return; const t = setInterval(() => tic((x) => x + 1), 500); return () => clearInterval(t) }, [hasta])
  if (!hasta) return null
  return Math.max(0, Math.ceil((new Date(hasta).getTime() - ahora()) / 1000))
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

type Resultado = { estado: string; puntos: number; intentos: number; max_intentos: number } | null

export function DetalleMision({ m, sesion, ahora, onCambio, onCerrar }: { m: Mision; sesion: string; ahora: () => number; onCambio: () => void; onCerrar: () => void }) {
  const toast = useToast()
  const [res, setRes] = useState<Resultado>(null)
  const [limite, setLimite] = useState<string | null>(m.limite_hasta)
  const restante = useRestante(limite, ahora)
  const abierta = ['disponible', 'en_progreso', 'rechazada'].includes(m.estado) && m.intentos < m.max_intentos
  const sinTiempo = restante === 0 && limite != null

  // al abrir una misión con tiempo, arranca el reloj del servidor
  useEffect(() => {
    if (abierta && m.limite_seg && !m.limite_hasta) api.iniciar(sesion, m.id).then((r) => r.ok && setLimite(r.limite_hasta))
  }, [m.id])  // eslint-disable-line

  const terminar = (r: NonNullable<Resultado>) => {
    setRes(r); soltarClaveEnvio(m.id); onCambio()
    if (r.estado === 'completada') { confeti(['#d4af37', '#ffffff', '#f1dfae', '#ff2fd0', '#3d7bff']); vibrar([60, 40, 60]); sonar('puntos') }
    else vibrar(40)
  }
  const enviar = async (resp: Record<string, unknown>) => {
    const r = await api.enviar(sesion, m.id, resp, claveEnvio(m.id))
    if (!r.ok) { toast(msg(r.error), 'error'); if (['tiempo_agotado', 'sin_intentos', 'evento_cerrado', 'mision_completada'].includes(r.error)) onCambio(); return false }
    terminar(r); return true
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4 pr-9">
        <motion.span initial={{ scale: .5, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}
          className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-onprimary shadow-[0_8px_30px_-8px_var(--primary)]" style={{ background: 'linear-gradient(135deg,var(--primary),var(--accent))' }}><Icon n={m.icono} size={28} /></motion.span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-extrabold leading-tight">{m.titulo}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted"><Etiqueta estado={m.estado} /><span>{DIF[m.dificultad]} · {m.puntos} pts{m.requiere_aprobacion ? ' · la aprueba el animador' : ''}</span></div>
        </div>
      </div>
      {m.descripcion && <p className="text-[0.95rem] leading-relaxed text-ink/90">{m.descripcion}</p>}
      {m.ajustes.pista && <p className="rounded-xl bg-bg px-4 py-3 text-sm"><b className="text-primary">Pista: </b>{m.ajustes.pista}</p>}

      {restante !== null && abierta && (
        <div className={`flex items-center justify-between rounded-xl px-4 py-3 ${restante < 20 ? 'bg-red-500/15 text-red-300' : 'bg-bg'}`}>
          <span className="flex items-center gap-2 text-sm"><Icon n="clock" size={18} /> Tiempo</span>
          <b className="font-display text-xl tabular-nums">{mmss(restante)}</b>
        </div>
      )}
      {m.estado === 'rechazada' && m.motivo && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{m.motivo}</p>}
      {m.max_intentos > 1 && abierta && <p className="text-xs text-muted">Intentos usados: {m.intentos} de {m.max_intentos}</p>}

      {res ? <Resultado r={res} m={m} onCerrar={onCerrar} />
        : m.estado === 'bloqueada' ? <Aviso icono="lock" t={m.desbloquea ? 'Se desbloquea más tarde.' : 'Completá la misión anterior para desbloquearla.'} />
        : m.estado === 'completada' ? <Aviso icono="check" t="¡Misión cumplida! Los puntos ya están en tu cuenta." />
        : m.estado === 'pendiente_aprobacion' || m.estado === 'enviada' ? <Aviso icono="clock" t="Enviada. El animador la está revisando: te avisamos apenas esté." />
        : m.estado === 'expirada' || sinTiempo ? <Aviso icono="clock" t="Esta misión ya venció." />
        : !abierta ? <Aviso icono="x" t="Ya usaste todos los intentos de esta misión." />
        : <Formulario m={m} sesion={sesion} enviar={enviar} />}
    </div>
  )
}

const Aviso = ({ icono, t }: { icono: string; t: string }) => (
  <div className="flex items-center gap-3 rounded-xl bg-bg px-4 py-4 text-sm"><Icon n={icono} className="shrink-0 text-primary" /> {t}</div>
)

function Resultado({ r, m, onCerrar }: { r: NonNullable<Resultado>; m: Mision; onCerrar: () => void }) {
  const ok = r.estado === 'completada', pend = r.estado === 'pendiente_aprobacion'
  return (
    <motion.div initial={{ scale: .9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-4 text-center">
      <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', damping: 9, stiffness: 180 }}
        className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${ok ? 'bg-emerald-500/20 text-emerald-300' : pend ? 'bg-amber-500/20 text-amber-300' : 'bg-red-500/20 text-red-300'}`}>
        <Icon n={ok ? 'check' : pend ? 'clock' : 'x'} size={32} />
      </motion.div>
      {ok ? <motion.p initial={{ scale: .3, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: 'spring', damping: 11, delay: .15 }}
          className="glow-text font-display text-6xl font-extrabold leading-none">+{r.puntos}<span className="ml-1 text-2xl">pts</span></motion.p>
        : <h3 className="font-display text-xl font-extrabold">{pend ? '¡Enviada!' : 'Respuesta incorrecta'}</h3>}
      <p className="text-sm text-muted">{ok ? 'Misión cumplida.' : pend ? 'El animador la revisa y los puntos llegan apenas la apruebe.' : r.intentos < r.max_intentos ? `Te quedan ${r.max_intentos - r.intentos} intento(s).` : 'No te quedan intentos.'}</p>
      <button className="btn btn-primary w-full" onClick={onCerrar}>{ok || pend || r.intentos >= r.max_intentos ? 'Seguir' : 'Cerrar'}</button>
      <span className="hidden">{m.id}</span>
    </motion.div>
  )
}

function Formulario({ m, sesion, enviar }: { m: Mision; sesion: string; enviar: (r: Record<string, unknown>) => Promise<boolean> }) {
  const [ocupado, setOcupado] = useState(false)
  const k = `mision.${m.id}`
  const [texto, setTexto] = useState(() => borrador.leer(k))   // se conserva si se corta la conexión
  const [idx, setIdx] = useState<number | null>(null)
  const go = async (r: Record<string, unknown>) => { setOcupado(true); const ok = await enviar(r); if (ok) borrador.borrar(k); setOcupado(false) }

  if (m.tipo === 'foto' || m.tipo === 'video') return <Subida m={m} sesion={sesion} enviar={enviar} />
  if (m.tipo === 'quiz') return <Trivia m={m} enviar={enviar} />
  if (m.tipo === 'ruleta') return <Ruleta m={m} enviar={enviar} />
  if (m.tipo === 'memotest') return <Memotest enviar={enviar} />
  if (m.tipo === 'opcion') return (
    <div className="space-y-3">
      {m.ajustes.pregunta && <p className="font-display text-lg font-bold">{m.ajustes.pregunta}</p>}
      {(m.ajustes.opciones ?? []).map((o, i) => (
        <button key={i} onClick={() => { setIdx(i); vibrar(15) }} aria-pressed={idx === i}
          className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left ${idx === i ? 'border-primary bg-primary/10' : 'border-line bg-bg'}`}>
          <span className={`grid h-6 w-6 place-items-center rounded-full border-2 text-[10px] font-bold ${idx === i ? 'border-primary bg-primary text-onprimary' : 'border-line'}`}>{String.fromCharCode(65 + i)}</span>{o}
        </button>))}
      <button className="btn btn-primary w-full" disabled={idx === null || ocupado} onClick={() => go({ indice: idx })}>{ocupado ? 'Enviando…' : 'Responder'}</button>
    </div>)
  if (m.tipo === 'texto') return (
    <div className="space-y-3">
      <textarea className="input h-36 resize-none" maxLength={1000} placeholder={m.ajustes.placeholder ?? 'Escribí tu respuesta…'} value={texto}
        onChange={(e) => { setTexto(e.target.value); borrador.guardar(k, e.target.value) }} />
      <button className="btn btn-primary w-full" disabled={texto.trim().length < 3 || ocupado} onClick={() => go({ texto })}>{ocupado ? 'Enviando…' : 'Enviar'}</button>
    </div>)
  if (m.tipo === 'numero' || m.tipo === 'codigo' || m.tipo === 'qr') return (
    <div className="space-y-3">
      <label className="block"><span className="label">{m.tipo === 'numero' ? `Tu respuesta${m.ajustes.unidad ? ` (${m.ajustes.unidad})` : ''}` : m.tipo === 'qr' ? 'Código del QR de otra mesa' : 'Código secreto'}</span>
        <input className="input mt-1.5 text-center font-display text-xl tracking-wider" inputMode={m.tipo === 'numero' ? 'decimal' : 'text'} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          maxLength={m.tipo === 'numero' ? 16 : 80} value={texto} onChange={(e) => { setTexto(e.target.value); borrador.guardar(k, e.target.value) }} /></label>
      <button className="btn btn-primary w-full" disabled={!texto.trim() || ocupado}
        onClick={() => go(m.tipo === 'numero' ? { valor: texto.replace(',', '.').trim() } : { codigo: texto })}>{ocupado ? 'Verificando…' : 'Probar'}</button>
    </div>)
  // confirmación manual / aprobación del animador
  return (
    <button className="btn btn-primary w-full" disabled={ocupado} onClick={() => go({})}>
      {ocupado ? 'Enviando…' : m.tipo === 'animador' ? 'Avisar al animador' : 'Enviar para aprobación'}
    </button>)
}

type Estadio = 'idle' | 'preparando' | 'subiendo' | 'enviando'
function Subida({ m, sesion, enviar }: { m: Mision; sesion: string; enviar: (r: Record<string, unknown>) => Promise<boolean> }) {
  const toast = useToast()
  const esFoto = m.tipo === 'foto'
  const [archivo, setArchivo] = useState<Blob | null>(null)
  const [prev, setPrev] = useState<string | null>(null)
  const [consent, setConsent] = useState(false)
  const [estadio, setEstadio] = useState<Estadio>('idle')
  const [prog, setProg] = useState(0)
  const [fallo, setFallo] = useState('')
  const camara = useRef<HTMLInputElement>(null), galeria = useRef<HTMLInputElement>(null)
  const mediaId = useRef<string | null>(null)
  useEffect(() => () => { if (prev) URL.revokeObjectURL(prev) }, [prev])

  const elegir = async (f: File | undefined) => {
    if (!f) return
    setFallo('')
    const tipo = await detectarTipo(f)       // el tipo REAL, no la extensión
    if (!tipo || (esFoto && !tipo.startsWith('image/')) || (!esFoto && !tipo.startsWith('video/'))) { toast(`Elegí ${esFoto ? 'una foto' : 'un video'} válido.`, 'error'); return }
    try {
      let b: Blob = f
      if (esFoto) b = await comprimirFoto(f)
      else {
        if (f.size > 60 * 1048576) { toast('El video pesa demasiado (máximo 60 MB).', 'error'); return }
        const d = await duracionVideo(f)
        if (d > 45) { toast('El video dura demasiado (máximo 45 segundos).', 'error'); return }
      }
      if (prev) URL.revokeObjectURL(prev)
      mediaId.current = null; setArchivo(b); setPrev(URL.createObjectURL(b))
    } catch { toast('No pudimos leer ese archivo. Probá con otro.', 'error') }
  }

  const subir = async () => {
    if (!archivo) return
    setFallo(''); setEstadio('preparando'); setProg(0)
    try {
      const mime = (await detectarTipo(archivo)) ?? archivo.type
      if (!mediaId.current) {
        const hash = await sha256(archivo)
        const p = await api.pedirSubida(sesion, m.id, mime, archivo.size, hash)
        if (!p.ok) { setFallo(msg(p.error)); setEstadio('idle'); return }
        mediaId.current = p.media_id
        if (!p.ya_subido) {
          setEstadio('subiendo')
          const ok = await subirArchivo(p.ruta, archivo, mime, setProg)
          if (!ok) { setFallo('No pudimos subir el archivo. Revisá la conexión y reintentá.'); setEstadio('idle'); return }
        }
      }
      const c = await api.confirmarSubida(sesion, mediaId.current)
      if (!c.ok) { setFallo(msg(c.error)); if (c.error === 'archivo_no_llego') mediaId.current = null; setEstadio('idle'); return }
      setEstadio('enviando')
      const ok = await enviar({ media_ids: [mediaId.current] })
      if (!ok) setEstadio('idle')
    } catch { setFallo('Algo falló al preparar el archivo. Reintentá.'); setEstadio('idle') }
  }

  const ocupado = estadio !== 'idle'
  return (
    <div className="space-y-4">
      <input ref={camara} type="file" hidden accept={esFoto ? 'image/*' : 'video/*'} capture={esFoto ? 'environment' : 'user'} onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={galeria} type="file" hidden accept={esFoto ? 'image/*' : 'video/*'} onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = '' }} />
      {prev ? (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          {esFoto ? <img src={prev} alt="Vista previa" className="max-h-72 w-full object-contain" /> : <video src={prev} controls playsInline className="max-h-72 w-full" />}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button className="card grid place-items-center gap-2 py-7 text-sm font-semibold" onClick={() => camara.current?.click()}><Icon n={esFoto ? 'camera' : 'video'} size={30} className="text-primary" />{esFoto ? 'Sacar foto' : 'Grabar video'}</button>
          <button className="card grid place-items-center gap-2 py-7 text-sm font-semibold" onClick={() => galeria.current?.click()}><Icon n="upload" size={30} className="text-primary" />Elegir de la galería</button>
        </div>
      )}
      {prev && !ocupado && <button className="text-xs text-muted underline" onClick={() => { setArchivo(null); setPrev(null); mediaId.current = null }}>Elegir otro archivo</button>}
      <label className="flex items-start gap-3 rounded-xl bg-bg p-3 text-xs leading-relaxed text-muted">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Acepto que esta {esFoto ? 'foto' : 'imagen'} se guarde de forma privada y la vea el organizador. <b>Solo se muestra en pantalla gigante si el animador la autoriza.</b> Confirmo que quienes aparecen están de acuerdo y, si hay menores, que cuento con la autorización de sus padres o tutores.</span>
      </label>
      {ocupado && <div className="space-y-2"><Progreso valor={estadio === 'subiendo' ? prog : estadio === 'enviando' ? 1 : .05} /><p className="text-center text-xs text-muted">{estadio === 'preparando' ? 'Preparando…' : estadio === 'subiendo' ? `Subiendo… ${Math.round(prog * 100)}%` : 'Enviando tu misión…'}</p></div>}
      {fallo && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">{fallo}</p>}
      <button className="btn btn-primary w-full" disabled={!archivo || !consent || ocupado} onClick={subir}>{ocupado ? 'No cierres esta pantalla…' : fallo ? 'Reintentar' : 'Enviar misión'}</button>
    </div>
  )
}

export const ProximosDesafios = ({ ms, onAbrir }: { ms: Mision[]; onAbrir: (m: Mision) => void }) => {
  const prox = useMemo(() => ms.filter((m) => ['disponible', 'en_progreso', 'rechazada', 'bloqueada'].includes(m.estado)).slice(0, 3), [ms])
  if (!prox.length) return null
  return (
    <section>
      <h2 className="label mb-3">Próximos desafíos</h2>
      <div className="space-y-2.5">{prox.map((m, i) => (
        <motion.button key={m.id} onClick={() => onAbrir(m)} className="card flex w-full items-center gap-3 p-3.5 text-left"
          initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .1 + i * .08 }}>
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${m.estado === 'bloqueada' ? 'bg-bg text-muted' : 'text-onprimary'}`}
            style={m.estado === 'bloqueada' ? undefined : { background: 'linear-gradient(135deg,var(--primary),var(--accent))' }}><Icon n={m.estado === 'bloqueada' ? 'lock' : m.icono} /></span>
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{m.titulo}</b><span className="text-xs text-muted">{m.puntos} pts · {DIF[m.dificultad]}</span></span>
          <Icon n="chevron" size={18} className="text-muted" />
        </motion.button>))}</div>
    </section>
  )
}
