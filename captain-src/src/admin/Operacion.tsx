import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Emblema, Icon } from '../ui/Icon'
import { Progreso, useToast } from '../ui/bits'
import { Confirmar, Dialogo, type EventoFila } from './comun'
import { llamar, supa } from './supa'

interface Pend { id: string; mesa: number; equipo: string; mision: string; tipo: string; puntos: number; respuesta: Record<string, any>; fecha: string; media: { id: string; ruta: string; tipo: string; mime: string }[] }
interface Panel {
  ahora: string; evento: { estado: string; ranking_modo: string; ranking_visible: boolean }
  conteos: { mesas: number; equipos: number; conectados: number; pendientes: number; completadas: number; fotos: number }
  pendientes: Pend[]; ranking: { pos: number; mesa: number; equipo: string; avatar: string | null; color: string | null; puntos: number; misiones: number; variacion: number }[]
  actividad: { id: number; accion: string; actor: string; datos: Record<string, any>; fecha: string }[]
  equipos: { mesa: number; nombre: string | null; capitan: string | null; estado: string; conectado: boolean; puntos: number }[]
}
const ACCIONES: Record<string, string> = {
  evento_creado: 'Evento creado', accesos_generados: 'Accesos generados', acceso_revocado: 'Acceso revocado', primer_acceso: 'Primer ingreso de capitán', acepta_mision: 'Capitán aceptó la misión',
  equipo_guardado: 'Equipo creado', envio: 'Envío de misión', envio_aprobado: 'Envío aprobado', envio_rechazado: 'Envío rechazado', puntos_ajustados: 'Puntos ajustados',
  ranking_visible: 'Ranking mostrado', ranking_oculto: 'Ranking oculto', aviso: 'Aviso enviado', media_aprobada: 'Archivo aprobado', media_rechazada: 'Archivo rechazado', media_eliminado: 'Archivo eliminado',
  estado_activo: 'Evento activo', estado_pausado: 'Evento pausado', estado_finalizado: 'Evento finalizado', estado_programado: 'Evento programado', estado_archivado: 'Evento archivado', estado_borrador: 'Vuelto a borrador',
  misiones_agregadas: 'Misiones agregadas', acceso_persona: 'Acceso dado a una persona', acceso_persona_quitado: 'Acceso quitado',
}

export function Operacion({ ev, esSuper, onEstado }: { ev: EventoFila; esSuper: boolean; onEstado: () => void }) {
  const toast = useToast()
  const [p, setP] = useState<Panel | null>(null)
  const [fallo, setFallo] = useState(false)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [dlg, setDlg] = useState<null | { t: 'estado'; a: string } | { t: 'rechazo'; id: string } | { t: 'forzar' }>(null)
  const [motivo, setMotivo] = useState('')
  const [trabajando, setTrabajando] = useState(false)

  const cargar = useCallback(async () => {
    try { setP(await llamar<Panel>('cx_panel', { p_event: ev.id })); setFallo(false) } catch (e) { setFallo(true); if (!p) toast((e as Error).message, 'error') }
  }, [ev.id])  // eslint-disable-line
  useEffect(() => { cargar(); const t = setInterval(() => document.visibilityState === 'visible' && cargar(), 8000); return () => clearInterval(t) }, [cargar])

  // las fotos son privadas: se piden con URL firmada que vence a los 10 minutos
  const firmadas = useRef(new Set<string>())
  useEffect(() => {
    const faltan = (p?.pendientes ?? []).flatMap((x) => x.media).map((m) => m.ruta).filter((r) => !firmadas.current.has(r))
    if (!faltan.length) return
    faltan.forEach((r) => firmadas.current.add(r))
    supa.storage.from('cx-media').createSignedUrls(faltan, 600).then(({ data }) => data && setUrls((u) => ({ ...u, ...Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path as string, d.signedUrl as string])) })))
  }, [p?.pendientes])

  const estado = p?.evento.estado ?? ev.status
  const cambiar = async (a: string, forzar = false) => {
    setTrabajando(true)
    try {
      const r = await llamar<{ ok: boolean; error?: string; cantidad?: number }>('cx_set_estado', { p_event: ev.id, p_estado: a, p_forzar: forzar })
      if (!r.ok) { if (r.error === 'hay_pendientes') { setDlg({ t: 'forzar' }); setTrabajando(false); return } throw new Error(r.error === 'transicion_no_permitida' ? 'Ese cambio de estado no está permitido.' : r.error) }
      toast('Listo.', 'ok'); setDlg(null); await Promise.all([cargar(), onEstado()])
    } catch (e) { toast((e as Error).message, 'error') }
    setTrabajando(false)
  }
  const revisar = async (id: string, aprobar: boolean, mot?: string) => {
    setTrabajando(true)
    try {
      const r = await llamar<{ ok: boolean; error?: string }>('cx_revisar_envio', { p_envio: id, p_aprobar: aprobar, p_motivo: mot ?? null })
      if (!r.ok) throw new Error(r.error === 'ya_revisado' ? 'Otro operador ya lo revisó.' : r.error === 'falta_motivo' ? 'Escribí el motivo del rechazo.' : r.error)
      toast(aprobar ? 'Aprobada: los puntos ya se sumaron.' : 'Rechazada.', 'ok'); setDlg(null); setMotivo(''); cargar()
    } catch (e) { toast((e as Error).message, 'error') }
    setTrabajando(false)
  }

  if (!p) return fallo ? <p className="text-red-300">No se pudo cargar el panel.</p> : <div className="space-y-3"><div className="skeleton h-24" /><div className="skeleton h-48" /></div>
  const c = p.conteos
  const acciones: [string, string, string, boolean][] = ({
    borrador: esSuper ? [['programado', 'Programar', 'flag', false]] : [],
    programado: [['activo', 'Iniciar evento', 'play', false]],
    activo: [['pausado', 'Pausar juegos', 'pause', false], ['finalizado', 'Finalizar', 'flag', true]],
    pausado: [['activo', 'Reanudar juegos', 'play', false], ['finalizado', 'Finalizar', 'flag', true]],
    finalizado: esSuper ? [['archivado', 'Archivar', 'lock', true]] : [], archivado: [],
  } as Record<string, [string, string, string, boolean][]>)[estado] ?? []

  return (
    <div className="space-y-6">
      {fallo && <p className="rounded-xl bg-amber-500/15 px-4 py-2 text-xs text-amber-200">Sin conexión con el servidor: mostrando lo último que llegó. Reintentamos solos.</p>}
      <section className="card flex flex-wrap items-center gap-3 p-4">
        <span className="label mr-auto">Control del evento</span>
        {acciones.map(([a, n, ic, grave]) => (
          <button key={a} disabled={trabajando} onClick={() => (grave || a === 'activo' || a === 'pausado' ? setDlg({ t: 'estado', a }) : cambiar(a))} className={`btn ${grave ? 'btn-ghost' : 'btn-primary'} !min-h-11`}><Icon n={ic} size={16} /> {n}</button>))}
        {acciones.length === 0 && <span className="text-sm text-muted">Sin acciones disponibles en este estado.</span>}
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {([['Mesas', c.mesas], ['Equipos listos', c.equipos], ['Conectados', c.conectados], ['Por aprobar', c.pendientes], ['Misiones hechas', c.completadas], ['Archivos', c.fotos]] as const).map(([t, v]) => (
          <div key={t} className={`card p-4 text-center ${t === 'Por aprobar' && v ? 'border-amber-400/60' : ''}`}><b className="block font-display text-3xl tabular-nums">{v}</b><span className="text-[10px] uppercase tracking-wider text-muted">{t}</span></div>))}
      </section>
      {c.mesas > 0 && <Progreso valor={c.equipos / c.mesas} />}

      <section>
        <h2 className="label mb-3">Respuestas pendientes ({p.pendientes.length})</h2>
        {p.pendientes.length === 0 ? <p className="card p-6 text-center text-sm text-muted">No hay nada para aprobar. ¡Todo al día!</p> :
          <div className="grid gap-4 lg:grid-cols-2">{p.pendientes.map((x) => (
            <motion.div key={x.id} layout initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} className="card overflow-hidden">
              {x.media.map((m) => urls[m.ruta] ? (m.tipo === 'foto' ? <img key={m.id} src={urls[m.ruta]} alt="" loading="lazy" className="max-h-72 w-full bg-black object-contain" /> : <video key={m.id} src={urls[m.ruta]} controls preload="metadata" playsInline className="max-h-72 w-full bg-black" />)
                : <div key={m.id} className="skeleton h-40 rounded-none" />)}
              <div className="space-y-3 p-4">
                <div><b className="block">{x.mision}</b><span className="text-xs text-muted">Mesa {x.mesa} · {x.equipo} · {x.puntos} pts · {new Date(x.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span></div>
                {x.respuesta.texto && <p className="rounded-lg bg-bg p-3 text-sm">{x.respuesta.texto}</p>}
                {x.respuesta.codigo && <p className="rounded-lg bg-bg p-3 font-mono text-sm">{x.respuesta.codigo}</p>}
                <div className="flex gap-2"><button className="btn btn-ghost flex-1 !min-h-11" disabled={trabajando} onClick={() => { setMotivo(''); setDlg({ t: 'rechazo', id: x.id }) }}><Icon n="x" size={16} /> Rechazar</button>
                  <button className="btn btn-primary flex-1 !min-h-11" disabled={trabajando} onClick={() => revisar(x.id, true)}><Icon n="check" size={16} /> Aprobar</button></div>
              </div>
            </motion.div>))}</div>}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="label">Ranking</h2>
            {p.evento.ranking_modo === 'dj' && <button className="text-xs font-bold text-primary" onClick={async () => { try { await llamar('cx_ranking_mostrar', { p_event: ev.id, p_visible: !p.evento.ranking_visible }); cargar() } catch (e) { toast((e as Error).message, 'error') } }}>{p.evento.ranking_visible ? 'Ocultar a las mesas' : 'Mostrar a las mesas'}</button>}</div>
          <ul className="space-y-2">{p.ranking.length === 0 && <li className="card p-5 text-center text-sm text-muted">Todavía no hay equipos activos.</li>}
            {p.ranking.map((r) => (<li key={r.mesa} className="card flex items-center gap-3 p-3"><b className="w-6 text-center font-display">{r.pos}</b><Emblema avatar={r.avatar} color={r.color} size={34} />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.equipo} <span className="font-normal text-muted">· Mesa {r.mesa}</span></span><b className="tabular-nums">{r.puntos}</b></li>))}</ul>
        </section>
        <section className="space-y-6">
          <AjustePuntos ev={ev} equipos={p.equipos} onListo={cargar} />
          <Aviso ev={ev} equipos={p.equipos} onListo={cargar} />
        </section>
      </div>

      <section>
        <h2 className="label mb-3">Equipos</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{p.equipos.map((q) => (
          <div key={q.mesa} className="card p-3 text-xs"><div className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${q.conectado ? 'bg-emerald-400' : 'bg-surface2'}`} aria-label={q.conectado ? 'Conectado' : 'Desconectado'} /><b>Mesa {q.mesa}</b><span className="ml-auto tabular-nums">{q.puntos}</span></div>
            <p className="mt-1 truncate text-muted">{q.nombre ?? (q.estado === 'pendiente' ? 'Sin ingresar' : 'Armando equipo')}</p></div>))}</div>
      </section>

      <section>
        <h2 className="label mb-3">Actividad reciente</h2>
        <ul className="card divide-y divide-line">{p.actividad.length === 0 && <li className="p-4 text-sm text-muted">Sin actividad todavía.</li>}
          {p.actividad.slice(0, 25).map((a) => (<li key={a.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><span className="flex-1">{ACCIONES[a.accion] ?? a.accion}{a.datos?.mesa ? ` · mesa ${a.datos.mesa}` : ''}{a.datos?.motivo ? ` — ${a.datos.motivo}` : ''}</span>
            <span className="text-xs text-muted">{a.actor.startsWith('capitan') ? 'capitán' : a.actor}</span><span className="text-xs tabular-nums text-muted">{new Date(a.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span></li>))}</ul>
      </section>

      <Dialogo abierto={dlg?.t === 'estado'} onCerrar={() => setDlg(null)} titulo="Confirmar acción">
        {dlg?.t === 'estado' && <Confirmar texto={{ activo: '¿Iniciar el evento? Las misiones se habilitan para todas las mesas.', pausado: '¿Pausar los juegos? Nadie podrá enviar misiones hasta que reanudes.', finalizado: '¿Finalizar el evento? Se cierran los envíos y se calcula el ranking definitivo.', archivado: '¿Archivar el evento? Las sesiones de los capitanes dejan de funcionar.' }[dlg.a] ?? '¿Confirmás?'}
          peligro={dlg.a === 'finalizado' || dlg.a === 'archivado'} onNo={() => setDlg(null)} onSi={() => cambiar(dlg.a)} />}
      </Dialogo>
      <Dialogo abierto={dlg?.t === 'forzar'} onCerrar={() => setDlg(null)} titulo="Hay misiones sin revisar">
        <Confirmar texto={`Todavía hay ${c.pendientes} respuesta(s) pendientes. Podés volver y aprobarlas, o finalizar igual: se rechazan con el motivo «Cierre del evento».`} peligro si="Finalizar igual" onNo={() => setDlg(null)} onSi={() => cambiar('finalizado', true)} />
      </Dialogo>
      <Dialogo abierto={dlg?.t === 'rechazo'} onCerrar={() => setDlg(null)} titulo="Rechazar respuesta">
        <div className="space-y-4"><textarea className="input h-28 resize-none" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (lo ve el capitán). Ej: La foto salió movida, probá de nuevo." />
          <button className="btn btn-danger w-full" disabled={motivo.trim().length < 3 || trabajando} onClick={() => dlg?.t === 'rechazo' && revisar(dlg.id, false, motivo)}>Rechazar</button></div>
      </Dialogo>
    </div>)
}

function AjustePuntos({ ev, equipos, onListo }: { ev: EventoFila; equipos: Panel['equipos']; onListo: () => void }) {
  const toast = useToast()
  const [mesa, setMesa] = useState(1), [monto, setMonto] = useState(''), [mot, setMot] = useState(''), [clave, setClave] = useState(() => crypto.randomUUID()), [ocupado, setOcupado] = useState(false)
  const n = Number(monto)
  const enviar = async () => {
    setOcupado(true)
    try {
      const r = await llamar<{ ok: boolean; error?: string }>('cx_ajustar_puntos', { p_event: ev.id, p_mesa: mesa, p_monto: n, p_motivo: mot, p_idem: clave })
      if (!r.ok) throw new Error(r.error === 'monto_invalido' ? 'El monto debe ser distinto de 0 y hasta 5000.' : r.error === 'falta_motivo' ? 'Escribí el motivo.' : r.error)
      toast('Puntos registrados.', 'ok'); setMonto(''); setMot(''); setClave(crypto.randomUUID()); onListo()
    } catch (e) { toast((e as Error).message, 'error') }
    setOcupado(false)
  }
  return (
    <div className="card space-y-3 p-4"><h2 className="label">Sumar o descontar puntos</h2>
      <div className="grid grid-cols-2 gap-3"><select className="input" value={mesa} onChange={(e) => setMesa(Number(e.target.value))} aria-label="Mesa">{equipos.map((q) => <option key={q.mesa} value={q.mesa}>Mesa {q.mesa}{q.nombre ? ` · ${q.nombre}` : ''}</option>)}</select>
        <input className="input" type="number" inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="+50 / -20" aria-label="Puntos" /></div>
      <input className="input" value={mot} maxLength={200} onChange={(e) => setMot(e.target.value)} placeholder="Motivo (queda registrado)" />
      <button className="btn btn-primary w-full !min-h-11" disabled={!n || mot.trim().length < 3 || ocupado} onClick={enviar}>Registrar</button></div>)
}
function Aviso({ ev, equipos, onListo }: { ev: EventoFila; equipos: Panel['equipos']; onListo: () => void }) {
  const toast = useToast()
  const [mesa, setMesa] = useState(0), [t, setT] = useState(''), [m, setM] = useState('')
  return (
    <div className="card space-y-3 p-4"><h2 className="label">Avisar a las mesas</h2>
      <select className="input" value={mesa} onChange={(e) => setMesa(Number(e.target.value))} aria-label="Destino"><option value={0}>Todas las mesas</option>{equipos.map((q) => <option key={q.mesa} value={q.mesa}>Mesa {q.mesa}</option>)}</select>
      <input className="input" value={t} maxLength={80} onChange={(e) => setT(e.target.value)} placeholder="Título (ej: ¡A la pista!)" />
      <input className="input" value={m} maxLength={300} onChange={(e) => setM(e.target.value)} placeholder="Mensaje (opcional)" />
      <button className="btn btn-primary w-full !min-h-11" disabled={!t.trim()} onClick={async () => { try { await llamar('cx_avisar', { p_event: ev.id, p_mesa: mesa || null, p_titulo: t, p_mensaje: m || null, p_tipo: 'info' }); toast('Aviso enviado.', 'ok'); setT(''); setM(''); onListo() } catch (e) { toast((e as Error).message, 'error') } }}>Enviar aviso</button></div>)
}
