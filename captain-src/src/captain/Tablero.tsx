import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { rpc } from '../lib/api'
import { WHATSAPP, esMuestra, reiniciarMuestra } from '../lib/muestra'
import { confeti, guardarPrefs, leerPrefs, sonar, vibrar } from '../lib/fx'
import { avisosVistos } from '../lib/store'
import type { EstadoCapitan, Mision } from '../lib/types'
import { Emblema, Icon } from '../ui/Icon'
import { Hoja, Marca, Progreso, useToast } from '../ui/bits'
import { BannerRanking, LOGROS, Medalla, ModalCofre, ModalLogro, ModalNivel, Monedas, PildoraPuntos, TarjetaCofre, logrosVistos, type Logro } from './Recompensas'
import { DIF, DetalleMision, Etiqueta, ProximosDesafios, mmss, useRestante } from './Mision'

type Tab = 'inicio' | 'misiones' | 'ranking' | 'equipo'

function Contador({ valor }: { valor: number }) {
  const mv = useMotionValue(valor), txt = useTransform(mv, (v) => Math.round(v).toLocaleString('es-AR'))
  useEffect(() => { const c = animate(mv, valor, { duration: 1.1, ease: 'easeOut' }); return () => c.stop() }, [valor, mv])
  return <motion.span>{txt}</motion.span>
}

export function Tablero({ est, sesion, ahora, refrescar, onEditarEquipo, onSalir }: {
  est: EstadoCapitan; sesion: string; ahora: () => number; refrescar: () => Promise<void>; onEditarEquipo: () => void; onSalir: () => void
}) {
  const [tab, setTab] = useState<Tab>('inicio')
  const [sel, setSel] = useState<string | null>(null)
  const [avisos, setAvisos] = useState(false)
  const toast = useToast()
  const f = est.evento.funciones
  const verRanking = f.ranking !== false && (est.ranking.visible || est.evento.estado !== 'finalizado')
  const tabs: [Tab, string, string][] = [['inicio', 'home', 'Inicio'], ['misiones', 'list', 'Misiones'], ...(f.ranking ? [['ranking', 'trophy', 'Ranking'] as [Tab, string, string]] : []), ['equipo', 'users', 'Equipo']]
  const mision = est.misiones.find((m) => m.id === sel) ?? null
  const noLeidos = useMemo(() => est.avisos.filter((a) => new Date(a.fecha).getTime() > avisosVistos.leer(est.evento.slug, est.equipo.mesa)).length, [est.avisos, est.evento.slug, est.equipo.mesa, avisos])

  // aviso nuevo: toast + vibración + sonido (solo si el usuario los activó)
  const [conocidos, setConocidos] = useState<Set<string> | null>(null)
  useEffect(() => {
    const ids = new Set(est.avisos.map((a) => a.id))
    if (conocidos) est.avisos.filter((a) => !conocidos.has(a.id)).slice(0, 2).forEach((a) => {
      toast(`${a.titulo}${a.mensaje ? ': ' + a.mensaje : ''}`, 'info'); vibrar([50, 40, 50]); sonar(a.tipo === 'puntos' ? 'puntos' : 'alerta')
      if (a.tipo === 'puntos' || a.tipo === 'premio') confeti(['#d4af37', '#ffffff', '#f1dfae'])
    })
    setConocidos(ids)
  }, [est.avisos])  // eslint-disable-line

  // ── recompensas ──
  type Festejo = { t: 'nivel'; n: string } | { t: 'logro'; l: Logro }
  const [cola, setCola] = useState<Festejo[]>([])
  const [lluvia, setLluvia] = useState<{ id: number; n: number } | null>(null)
  const [subioA, setSubioA] = useState<number | null>(null)
  const [cofre, setCofre] = useState(false)
  const antes = useRef({ min: est.nivel.min, puntos: est.puntos, pos: est.ranking.posicion })
  const claveLogros = `${est.evento.slug}.${est.equipo.mesa}`
  useEffect(() => {
    const a = antes.current, nuevos: Festejo[] = []
    if (est.puntos > a.puntos) setLluvia({ id: Date.now(), n: est.puntos - a.puntos })
    if (est.nivel.min > a.min) nuevos.push({ t: 'nivel', n: est.nivel.nombre })
    if (a.pos && est.ranking.posicion && est.ranking.posicion < a.pos && est.puntos > 0) setSubioA(est.ranking.posicion)
    const vistos = logrosVistos.leer(claveLogros)
    const ganados = LOGROS.filter((l) => !vistos.includes(l.id) && l.ok(est))
    if (ganados.length) { logrosVistos.guardar(claveLogros, [...vistos, ...ganados.map((l) => l.id)]); ganados.forEach((l) => nuevos.push({ t: 'logro', l })) }
    if (nuevos.length) setCola((c) => [...c, ...nuevos])
    antes.current = { min: est.nivel.min, puntos: est.puntos, pos: est.ranking.posicion }
  }, [est])  // eslint-disable-line
  // los festejos grandes esperan a que se cierre la misión abierta: nunca interrumpen un juego
  const festejo = !mision && !cofre ? cola[0] ?? null : null
  const siguiente = () => setCola((c) => c.slice(1))
  const abrirCofre = async () => { const r = await rpc<{ puntos: number }>('cx_abrir_cofre', { p_sesion: sesion }); refrescar(); return r.ok ? r.puntos : null }

  const abrirAvisos = () => { setAvisos(true); avisosVistos.guardar(est.evento.slug, est.equipo.mesa, Date.now()) }
  const e = est.evento.estado

  return (
    <div className="fondo min-h-dvh pb-28">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-xl safe-t">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <Emblema avatar={est.equipo.avatar} color={est.equipo.color} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-bold leading-tight">{est.equipo.nombre ?? `Mesa ${est.equipo.mesa}`}</p>
            <p className="truncate text-[11px] text-muted">{est.evento.nombre} · Mesa {est.equipo.mesa}</p>
          </div>
          <PildoraPuntos puntos={est.puntos} />
          <button onClick={abrirAvisos} className="relative grid h-10 w-10 place-items-center rounded-full border border-line" aria-label="Avisos">
            <Icon n="bell" size={19} />
            {noLeidos > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-onprimary">{noLeidos}</span>}
          </button>
        </div>
        {e !== 'activo' && e !== 'finalizado' && (
          <div className="bg-primary/15 px-4 py-2 text-center text-xs font-semibold text-primary">
            {e === 'pausado' ? '⏸ Los juegos están en pausa. Esperá al animador.' : 'La fiesta todavía no empezó: las misiones se habilitan cuando arranque.'}
          </div>)}
      </header>

      <main className="mx-auto max-w-xl px-4 pt-5">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .22 }}>
            {tab === 'inicio' && <Inicio est={est} ahora={ahora} abrir={(m) => setSel(m.id)} ir={setTab} verRanking={verRanking} onCofre={() => setCofre(true)} />}
            {tab === 'misiones' && <ListaMisiones ms={est.misiones} ahora={ahora} abrir={(m) => setSel(m.id)} />}
            {tab === 'ranking' && <Ranking est={est} />}
            {tab === 'equipo' && <PestanaEquipo est={est} onEditar={onEditarEquipo} onSalir={onSalir} />}
          </motion.div>
        </AnimatePresence>
        <Marca pie />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/90 backdrop-blur-xl safe-b" aria-label="Secciones">
        <div className="mx-auto flex max-w-xl">
          {tabs.map(([id, ic, nombre]) => (
            <button key={id} onClick={() => { setTab(id); vibrar(10) }} aria-current={tab === id} className={`relative flex flex-1 flex-col items-center gap-1 py-3 text-[11px] font-semibold ${tab === id ? 'text-primary' : 'text-muted'}`}>
              {tab === id && <motion.span layoutId="tabsel" className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary" />}
              <Icon n={ic} size={22} />{nombre}
            </button>))}
        </div>
      </nav>

      <Hoja abierta={!!mision} onCerrar={() => setSel(null)} titulo={mision?.titulo}>
        {mision && <DetalleMision key={mision.id} m={mision} sesion={sesion} ahora={ahora} onCambio={() => { refrescar() }} onCerrar={() => setSel(null)} />}
      </Hoja>
      <Monedas lluvia={lluvia} />
      <BannerRanking pos={subioA} onFin={() => setSubioA(null)} />
      <AnimatePresence>
        {festejo?.t === 'nivel' && <ModalNivel key={'n' + festejo.n} nombre={festejo.n} onCerrar={siguiente} />}
        {festejo?.t === 'logro' && <ModalLogro key={'l' + festejo.l.id} logro={festejo.l} onCerrar={siguiente} />}
        {cofre && <ModalCofre key="cofre" abrir={abrirCofre} onCerrar={() => setCofre(false)} />}
      </AnimatePresence>
      <Hoja abierta={avisos} onCerrar={() => setAvisos(false)} titulo="Avisos">
        <h2 className="mb-4 font-display text-xl font-extrabold">Avisos</h2>
        {est.avisos.length === 0 ? <p className="py-8 text-center text-sm text-muted">Todavía no hay avisos.</p> :
          <ul className="space-y-2.5">{est.avisos.map((a) => (
            <li key={a.id} className="card p-3.5"><b className="text-sm">{a.titulo}</b>{a.mensaje && <p className="mt-0.5 text-sm text-muted">{a.mensaje}</p>}
              <p className="mt-1 text-[10px] text-muted">{new Date(a.fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</p></li>))}</ul>}
      </Hoja>
    </div>
  )
}

function Inicio({ est, ahora, abrir, ir, verRanking, onCofre }: { est: EstadoCapitan; ahora: () => number; abrir: (m: Mision) => void; ir: (t: Tab) => void; verRanking: boolean; onCofre: () => void }) {
  const total = est.misiones.length, ok = est.misiones.filter((m) => m.estado === 'completada').length
  const n = est.nivel
  const prog = n.siguiente_min ? (est.puntos - n.min) / (n.siguiente_min - n.min) : 1
  const pend = est.misiones.filter((m) => m.estado === 'pendiente_aprobacion').length
  return (
    <div className="space-y-6">
      <AnimatePresence>{!!est.cofres && <TarjetaCofre key="cofre" n={est.cofres} onAbrir={onCofre} />}</AnimatePresence>
      <div className="card relative overflow-hidden p-5" style={{ borderColor: est.equipo.color ?? undefined }}>
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full opacity-25 blur-2xl" style={{ background: est.equipo.color ?? 'var(--primary)' }} />
        <p className="label">Puntos</p>
        <p className="glow-text font-display text-6xl font-extrabold leading-none tabular-nums"><Contador valor={est.puntos} /></p>
        <div className="mt-5 flex items-center justify-between text-xs"><b className="text-primary">{n.nombre}</b><span className="text-muted">{n.siguiente ? `${n.siguiente_min! - est.puntos} pts para ${n.siguiente}` : 'Nivel máximo'}</span></div>
        <Progreso valor={prog} className="mt-1.5" />
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <Dato t="Misiones" v={`${ok}/${total}`} />
          <Dato t="Ranking" v={verRanking && est.ranking.posicion ? `#${est.ranking.posicion}` : '—'} onClick={verRanking ? () => ir('ranking') : undefined} />
          <Dato t="En revisión" v={String(pend)} />
        </div>
      </div>
      {total > 0 && <div><div className="mb-1.5 flex justify-between text-xs"><span className="label">Progreso de misiones</span><span className="text-muted">{Math.round((ok / total) * 100)}%</span></div><Progreso valor={ok / total} /></div>}
      <ProximosDesafios ms={est.misiones} onAbrir={abrir} />
      {esMuestra() && <CartelMuestra />}
      <section>
        <h2 className="label mb-3">Niveles</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {[{ nombre: 'Recluta', min: 0 }, { nombre: 'Capitán', min: 300 }, { nombre: 'Capitán de élite', min: 700 }, { nombre: 'Leyenda de la fiesta', min: 1200 }].map((x) => {
            const g = est.puntos >= x.min
            return <div key={x.nombre} className={`card flex items-center gap-3 p-3 ${g ? '' : 'opacity-50'}`}><span className={`grid h-9 w-9 place-items-center rounded-lg ${g ? 'bg-primary text-onprimary' : 'bg-bg text-muted'}`}><Icon n={g ? 'trophy' : 'lock'} size={18} /></span>
              <span className="min-w-0"><b className="block truncate text-xs">{x.nombre}</b><span className="text-[10px] text-muted">{x.min} pts</span></span></div>
          })}
        </div>
      </section>
      <section>
        <div className="mb-3 flex items-baseline justify-between"><h2 className="label">Logros</h2><span className="text-xs text-muted">{LOGROS.filter((l) => l.ok(est)).length}/{LOGROS.length}</span></div>
        <div className="grid grid-cols-3 gap-2.5">
          {LOGROS.map((l, k) => { const g = l.ok(est); return (
            <motion.div key={l.id} initial={{ opacity: 0, scale: .8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: k * .05 }} className={`card flex flex-col items-center gap-2 p-3 text-center ${g ? '' : 'opacity-55'}`}>
              <Medalla icono={l.icono} size={52} apagada={!g} />
              <span className="text-[10px] font-bold leading-tight">{l.nombre}</span>
            </motion.div>) })}
        </div>
      </section>
    </div>
  )
}
const Dato = ({ t, v, onClick }: { t: string; v: string; onClick?: () => void }) => (
  <button disabled={!onClick} onClick={onClick} className="rounded-xl bg-bg py-3"><b className="block font-display text-xl">{v}</b><span className="text-[10px] uppercase tracking-wider text-muted">{t}</span></button>
)

const FILTROS = [['todas', 'Todas'], ['disp', 'Disponibles'], ['rev', 'En revisión'], ['ok', 'Completadas']] as const
function ListaMisiones({ ms, ahora, abrir }: { ms: Mision[]; ahora: () => number; abrir: (m: Mision) => void }) {
  const [fl, setFl] = useState<(typeof FILTROS)[number][0]>('todas')
  const ver = ms.filter((m) => fl === 'todas' ? true : fl === 'disp' ? ['disponible', 'en_progreso', 'rechazada'].includes(m.estado) : fl === 'rev' ? ['pendiente_aprobacion', 'enviada'].includes(m.estado) : m.estado === 'completada')
  return (
    <div>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">{FILTROS.map(([id, n]) => (
        <button key={id} onClick={() => setFl(id)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold ${fl === id ? 'bg-primary text-onprimary' : 'border border-line text-muted'}`}>{n}</button>))}</div>
      {ver.length === 0 ? <p className="py-12 text-center text-sm text-muted">No hay misiones en esta lista.</p> :
        <ul className="space-y-3">{ver.map((m, i) => <FilaMision key={m.id} m={m} i={i} ahora={ahora} abrir={abrir} />)}</ul>}
    </div>)
}
function FilaMision({ m, i, ahora, abrir }: { m: Mision; i: number; ahora: () => number; abrir: (m: Mision) => void }) {
  const resto = useRestante(m.estado === 'en_progreso' ? m.limite_hasta : null, ahora)
  const bloq = m.estado === 'bloqueada' || m.estado === 'expirada'
  return (
    <motion.li initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * .04 }}>
      <button onClick={() => abrir(m)} className={`card flex w-full items-center gap-4 p-4 text-left ${bloq ? 'opacity-60' : ''}`}>
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${m.estado === 'completada' ? 'bg-emerald-500/20 text-emerald-300' : bloq ? 'bg-bg text-muted' : 'text-onprimary shadow-[0_6px_20px_-8px_var(--primary)]'}`}
          style={m.estado !== 'completada' && !bloq ? { background: 'linear-gradient(135deg,var(--primary),var(--accent))' } : undefined}><motion.span key={m.estado} className="grid place-items-center" initial={m.estado === 'completada' ? { scale: 2.4, rotate: -25, opacity: 0 } : false} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', damping: 10 }}><Icon n={m.estado === 'completada' ? 'check' : m.estado === 'bloqueada' ? 'lock' : m.icono} size={24} /></motion.span></span>
        <span className="min-w-0 flex-1">
          <span className="text-[10px] font-bold uppercase tracking-[.14em] text-primary/80">{m.categoria}</span>
          <b className="block text-[0.95rem] leading-snug">{m.titulo}</b>
          <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted"><Etiqueta estado={m.estado} /><span>{DIF[m.dificultad]}</span>{resto !== null && <b className="text-primary">⏱ {mmss(resto)}</b>}</span>
        </span>
        <span className="shrink-0 text-right"><b className="block font-display text-lg leading-none text-primary">{m.puntos}</b><span className="text-[10px] uppercase tracking-wider text-muted">pts</span></span>
      </button>
    </motion.li>)
}

function Ranking({ est }: { est: EstadoCapitan }) {
  const r = est.ranking
  if (!r.visible) return (
    <div className="grid place-items-center gap-3 py-20 text-center"><span className="grid h-16 w-16 place-items-center rounded-2xl bg-surface text-primary"><Icon n="lock" size={30} /></span>
      <h2 className="font-display text-xl font-bold">El ranking es una sorpresa</h2><p className="max-w-xs text-sm text-muted">Se revela más adelante en la fiesta. ¡Seguí sumando puntos!</p></div>)
  const medalla = ['#f5c542', '#cfd5de', '#cd8a4b']
  return (
    <div>
      <div className="mb-5 text-center"><p className="label">Tu posición</p><p className="glow-text font-display text-5xl font-extrabold">#{r.posicion ?? '—'}</p><p className="text-xs text-muted">de {r.total ?? 0} equipos</p></div>
      <ul className="space-y-2.5">{r.filas.map((x) => (
        <motion.li key={x.mesa} layout transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className={`card flex items-center gap-3 p-3 ${x.es_mia ? 'border-primary bg-primary/10' : ''}`}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold" style={{ background: medalla[x.pos - 1] ?? 'var(--surface2)', color: x.pos <= 3 ? '#1b1b1b' : 'var(--muted)' }}>{x.pos}</span>
          <Emblema avatar={x.avatar} color={x.color} size={38} />
          <span className="min-w-0 flex-1"><b className="block truncate text-sm">{x.equipo}{x.es_mia ? ' (vos)' : ''}</b><span className="text-[11px] text-muted">Mesa {x.mesa} · {x.misiones} {x.misiones === 1 ? 'misión' : 'misiones'}</span></span>
          <span className="text-right"><b className="block font-display text-lg tabular-nums">{x.puntos.toLocaleString('es-AR')}</b>
            {x.variacion !== 0 && <span className={`text-[11px] font-bold ${x.variacion > 0 ? 'text-emerald-400' : 'text-red-400'}`}>{x.variacion > 0 ? '▲' : '▼'} {Math.abs(x.variacion)}</span>}</span>
        </motion.li>))}</ul>
    </div>)
}

function PestanaEquipo({ est, onEditar, onSalir }: { est: EstadoCapitan; onEditar: () => void; onSalir: () => void }) {
  const [p, setP] = useState(leerPrefs())
  const cambiar = (x: Partial<typeof p>) => { const n = { ...p, ...x }; setP(n); guardarPrefs(n); if (x.sonido) sonar('ok'); if (x.vibracion) navigator.vibrate?.(30) }
  return (
    <div className="space-y-5">
      <div className="card p-5 text-center">
        <div className="mb-3 flex justify-center"><Emblema avatar={est.equipo.avatar} color={est.equipo.color} size={84} /></div>
        <h2 className="font-display text-2xl font-extrabold">{est.equipo.nombre ?? `Mesa ${est.equipo.mesa}`}</h2>
        <p className="text-sm text-muted">Capitán {est.equipo.capitan} · Mesa {est.equipo.mesa}</p>
        {est.equipo.grito && <p className="mt-3 text-sm italic text-primary">“{est.equipo.grito}”</p>}
        <button className="btn btn-ghost mt-5" onClick={onEditar}><Icon n="edit" size={16} /> Editar equipo</button>
      </div>
      <div className="card divide-y divide-line">
        {([['sonido', 'sound', 'Sonidos', 'Efectos al ganar puntos'], ['vibracion', 'bolt', 'Vibración', 'Al recibir avisos y completar misiones']] as const).map(([k, ic, t, d]) => (
          <button key={k} onClick={() => cambiar({ [k]: !p[k] })} className="flex w-full items-center gap-4 p-4 text-left" role="switch" aria-checked={p[k]}>
            <Icon n={ic} className="text-primary" /><span className="flex-1"><b className="block text-sm">{t}</b><span className="text-xs text-muted">{d}</span></span>
            <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${p[k] ? 'justify-end bg-primary' : 'justify-start bg-surface2'}`}><motion.span layout className="h-5 w-5 rounded-full bg-white" /></span>
          </button>))}
      </div>
      {esMuestra() ? (<>
        <CartelMuestra />
        <button className="btn btn-ghost w-full" onClick={async () => { await rpc('cx_muestra_final', {}); location.reload() }}><Icon n="trophy" size={16} /> Ver cómo termina la noche</button>
        <button className="btn btn-ghost w-full text-muted" onClick={() => { reiniciarMuestra(); location.replace(location.pathname + '#/muestra'); location.reload() }}><Icon n="play" size={16} /> Empezar la muestra de nuevo</button>
      </>) : <button className="btn btn-ghost w-full text-muted" onClick={onSalir}><Icon n="logout" size={16} /> Salir en este teléfono</button>}
    </div>)
}

/** Cuando el evento termina: el resultado final de la mesa. */
export function Final({ est }: { est: EstadoCapitan }) {
  useEffect(() => { confeti(['#d4af37', '#ffffff', '#f1dfae', '#ff2fd0', '#3d7bff'], 140) }, [])
  return (
    <div className="fondo grid min-h-dvh place-items-center px-6 py-10 text-center">
      <div className="max-w-sm">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', damping: 10 }} className="mx-auto mb-6 grid h-24 w-24 place-items-center rounded-full bg-primary text-onprimary"><Icon n="trophy" size={46} /></motion.div>
        <h1 className="glow-text mb-2 text-4xl font-extrabold uppercase">Misión cumplida.</h1>
        <p className="mb-8 text-muted">Gracias por formar parte de una noche inolvidable.</p>
        <div className="card grid grid-cols-3 gap-2 p-4">
          <Dato t="Posición" v={est.ranking.posicion ? `#${est.ranking.posicion}` : '—'} /><Dato t="Puntos" v={String(est.puntos)} /><Dato t="Misiones" v={String(est.completadas)} />
        </div>
        <p className="mt-6 text-sm"><b>{est.equipo.nombre}</b> · Mesa {est.equipo.mesa}</p>
        {esMuestra() && <div className="mt-8 space-y-3 text-left"><CartelMuestra />
          <button className="btn btn-ghost w-full" onClick={async () => { await rpc('cx_muestra_final', {}); location.reload() }}>Volver a la fiesta</button></div>}
        <Marca pie />
      </div>
    </div>)
}

/** Solo en la muestra: quién lo hace y cómo pedirlo. */
function CartelMuestra() {
  return (
    <div className="card relative overflow-hidden p-5">
      <div className="pointer-events-none absolute -left-10 -top-12 h-40 w-40 rounded-full bg-primary/25 blur-2xl" />
      <p className="label">Esto es una muestra</p>
      <p className="mt-1 font-display text-lg font-bold leading-snug">¿Querés Captain Experience en tu fiesta?</p>
      <p className="mt-1 text-sm text-muted">Cada mesa recibe su QR, las misiones y la trivia se arman con datos reales de quien festeja, y el animador lo maneja todo desde la pista.</p>
      <a href={WHATSAPP} target="_blank" rel="noopener" className="btn btn-primary mt-4 w-full"><Icon n="message" size={18} /> Escribinos por WhatsApp</a>
    </div>)
}
