import { useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { useToast } from '../ui/bits'
import { Campo, Interruptor, TIPOS_EVENTO, type EventoFila } from './comun'
import { llamar, ok, supa } from './supa'

interface Acceso { usuario: string; email: string; rol: string }
const ROLES: Record<string, string> = { client: 'Cliente', dj: 'DJ / animador', operator: 'Operador' }
const FUNCIONES: [string, string][] = [['fotos', 'Fotografías y videos'], ['ranking', 'Ranking'], ['puntos', 'Sistema de puntos'], ['trivia', 'Trivias'], ['ruleta', 'Ruleta'], ['bingo', 'Bingo'], ['panel_dj', 'Panel del DJ'], ['pantalla', 'Pantalla gigante'], ['sorpresa', 'Misiones sorpresa'], ['votaciones', 'Votaciones']]

export function Ajustes({ ev, onGuardado }: { ev: EventoFila; onGuardado: () => void }) {
  const toast = useToast()
  const s = ev.settings
  const [f, setF] = useState({
    name: ev.name, honoree: ev.honoree ?? '', tipo: ev.event_type, fecha: ev.event_date ?? '', paquete: ev.package_id ?? '', tema: ev.theme_id ?? '', retencion: ev.retention_days,
    ranking: s.ranking_mode ?? 'siempre', tb0: s.tiebreak?.[0] ?? 'misiones', tb1: s.tiebreak?.[1] ?? 'rapidez',
    campos: { nombre: true, avatar: true, color: true, grito: true, ...(s.team_fields ?? {}) } as Record<string, boolean>,
    mision: s.copy?.mision ?? '', sello: s.tarjeta?.sello ?? '', titulo: s.tarjeta?.titulo ?? '', linea: s.tarjeta?.linea ?? '', instruccion: s.tarjeta?.instruccion ?? '',
    fotoMb: s.limites?.foto_mb ?? 8, videoMb: s.limites?.video_mb ?? 60,
  })
  const [over, setOver] = useState<Record<string, boolean | undefined>>(ev.feature_overrides ?? {})
  const [paquetes, setPaquetes] = useState<{ id: string; name: string }[]>([]), [temas, setTemas] = useState<{ id: string; name: string }[]>([])
  const [accesos, setAccesos] = useState<Acceso[]>([]), [email, setEmail] = useState(''), [rol, setRol] = useState('dj')
  const [ocupado, setOcupado] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const cargarAcc = () => llamar<Acceso[]>('cx_accesos_evento', { p_event: ev.id }).then(setAccesos).catch(() => {})
  useEffect(() => { supa.from('cx_packages').select('id,name').then(({ data }) => setPaquetes(data ?? [])); supa.from('cx_themes').select('id,name').then(({ data }) => setTemas(data ?? [])); cargarAcc() }, [])  // eslint-disable-line

  const guardar = async () => {
    setOcupado(true)
    try {
      const settings = { ...ev.settings, ranking_mode: f.ranking, tiebreak: [f.tb0, f.tb1], team_fields: f.campos, copy: { ...(ev.settings.copy ?? {}), mision: f.mision || undefined },
        tarjeta: { sello: f.sello || undefined, titulo: f.titulo || undefined, linea: f.linea || undefined, instruccion: f.instruccion || undefined }, limites: { ...(ev.settings.limites ?? {}), foto_mb: Number(f.fotoMb) || 8, video_mb: Number(f.videoMb) || 60 } }
      const fo = Object.fromEntries(Object.entries(over).filter(([, v]) => v !== undefined))
      ok(await supa.from('cx_events').update({ name: f.name.trim(), honoree: f.honoree.trim() || null, event_type: f.tipo, event_date: f.fecha || null, package_id: f.paquete || null, theme_id: f.tema || null, retention_days: Number(f.retencion) || 30, settings, feature_overrides: fo }).eq('id', ev.id).select('id'))
      toast('Ajustes guardados.', 'ok'); onGuardado()
    } catch (e) { toast((e as Error).message, 'error') }
    setOcupado(false)
  }
  return (
    <div className="space-y-6">
      <section className="card space-y-4 p-5"><h2 className="font-display text-lg font-bold">Datos del evento</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo t="Nombre"><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} /></Campo>
          <Campo t="Homenajeado/a"><input className="input" value={f.honoree} onChange={(e) => set({ honoree: e.target.value })} /></Campo>
          <Campo t="Tipo"><select className="input" value={f.tipo} onChange={(e) => set({ tipo: e.target.value })}>{TIPOS_EVENTO.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Campo>
          <Campo t="Fecha"><input className="input" type="date" value={f.fecha} onChange={(e) => set({ fecha: e.target.value })} /></Campo>
          <Campo t="Paquete"><select className="input" value={f.paquete} onChange={(e) => set({ paquete: e.target.value })}>{paquetes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Campo>
          <Campo t="Plantilla visual"><select className="input" value={f.tema} onChange={(e) => set({ tema: e.target.value })}>{temas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Campo>
        </div></section>

      <section className="card space-y-4 p-5"><h2 className="font-display text-lg font-bold">Juego</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo t="Ranking"><select className="input" value={f.ranking} onChange={(e) => set({ ranking: e.target.value })}><option value="siempre">Siempre visible</option><option value="dj">Lo muestra el DJ</option><option value="oculto">Oculto hasta el final</option></select></Campo>
          <Campo t="Desempate 1"><select className="input" value={f.tb0} onChange={(e) => set({ tb0: e.target.value })}><option value="misiones">Más misiones</option><option value="rapidez">Llegó antes</option></select></Campo>
          <Campo t="Desempate 2"><select className="input" value={f.tb1} onChange={(e) => set({ tb1: e.target.value })}><option value="rapidez">Llegó antes</option><option value="misiones">Más misiones</option></select></Campo></div>
        <div><span className="label">Qué completa el capitán al crear su equipo</span><div className="mt-2 grid gap-2 sm:grid-cols-2">
          {([['nombre', 'Nombre del equipo'], ['avatar', 'Emblema'], ['color', 'Color'], ['grito', 'Grito de guerra']] as const).map(([k, n]) => <Interruptor key={k} valor={!!f.campos[k]} onCambio={(v) => set({ campos: { ...f.campos, [k]: v } })} t={n} />)}</div></div>
        <Campo t="Mensaje de bienvenida (opcional)" ayuda="Reemplaza «Tu misión será liderar a tu equipo…»."><textarea className="input h-20 resize-none" maxLength={300} value={f.mision} onChange={(e) => set({ mision: e.target.value })} /></Campo>
        <div className="grid gap-4 sm:grid-cols-2"><Campo t="Foto: máximo (MB)"><input className="input" type="number" min={1} max={20} value={f.fotoMb} onChange={(e) => set({ fotoMb: Number(e.target.value) })} /></Campo>
          <Campo t="Video: máximo (MB)"><input className="input" type="number" min={5} max={60} value={f.videoMb} onChange={(e) => set({ videoMb: Number(e.target.value) })} /></Campo></div>
        <Campo t="Conservar archivos (días)" ayuda="Pasado ese tiempo el contenido se puede borrar."><input className="input" type="number" min={1} max={365} value={f.retencion} onChange={(e) => set({ retencion: Number(e.target.value) })} /></Campo>
      </section>

      <section className="card space-y-4 p-5"><h2 className="font-display text-lg font-bold">Textos de la tarjeta impresa</h2>
        <div className="grid gap-4 sm:grid-cols-2"><Campo t="Sello"><input className="input" value={f.sello} placeholder="CONFIDENCIAL" onChange={(e) => set({ sello: e.target.value })} /></Campo>
          <Campo t="Título"><input className="input" value={f.titulo} placeholder="Has sido elegido para una misión especial." onChange={(e) => set({ titulo: e.target.value })} /></Campo>
          <Campo t="Frase"><input className="input" value={f.linea} placeholder="Esta noche, tu mesa depende de vos." onChange={(e) => set({ linea: e.target.value })} /></Campo>
          <Campo t="Instrucción"><input className="input" value={f.instruccion} placeholder="Escaneá el código para descubrir tu misión." onChange={(e) => set({ instruccion: e.target.value })} /></Campo></div></section>

      <section className="card space-y-3 p-5"><h2 className="font-display text-lg font-bold">Funciones de este evento</h2>
        <p className="text-xs text-muted">Por defecto manda el paquete. Acá podés encender o apagar una función solo para este evento.</p>
        <div className="grid gap-2 sm:grid-cols-2">{FUNCIONES.map(([k, n]) => (
          <div key={k} className="flex items-center gap-3 rounded-xl border border-line bg-bg p-3 text-sm"><span className="flex-1">{n}</span>
            <select className="input !w-auto !py-1.5 text-xs" value={over[k] === undefined ? '' : over[k] ? 'si' : 'no'} aria-label={n} onChange={(e) => setOver({ ...over, [k]: e.target.value === '' ? undefined : e.target.value === 'si' })}>
              <option value="">Según paquete</option><option value="si">Activada</option><option value="no">Desactivada</option></select></div>))}</div></section>

      <button className="btn btn-primary w-full sm:w-auto" disabled={ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar ajustes'}</button>

      <section className="card space-y-4 p-5"><h2 className="font-display text-lg font-bold">Personas con acceso</h2>
        <p className="text-xs text-muted">La cuenta (email y contraseña) se crea en Supabase → Authentication → Users. Después se la asigna acá.</p>
        <ul className="divide-y divide-line">{accesos.length === 0 && <li className="py-3 text-sm text-muted">Nadie asignado todavía.</li>}
          {accesos.map((a) => (<li key={a.usuario} className="flex items-center gap-3 py-2.5 text-sm"><span className="flex-1">{a.email}</span><span className="text-xs text-muted">{ROLES[a.rol]}</span>
            <button aria-label="Quitar acceso" className="text-muted" onClick={async () => { try { await llamar('cx_quitar_acceso', { p_event: ev.id, p_user: a.usuario }); cargarAcc() } catch (e) { toast((e as Error).message, 'error') } }}><Icon n="x" size={16} /></button></li>))}</ul>
        <div className="flex flex-wrap gap-3"><input className="input flex-1 !min-w-48" type="email" placeholder="email@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="input !w-auto" value={rol} onChange={(e) => setRol(e.target.value)}>{Object.entries(ROLES).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
          <button className="btn btn-primary !min-h-12" disabled={!email.includes('@')} onClick={async () => { try { const r = await llamar<{ ok: boolean; error?: string }>('cx_dar_acceso', { p_event: ev.id, p_email: email, p_rol: rol }); if (!r.ok) throw new Error(r.error === 'usuario_inexistente' ? 'No hay ninguna cuenta con ese email. Primero hay que crearla en Supabase (Authentication → Users).' : 'No se pudo asignar.'); setEmail(''); cargarAcc(); toast('Acceso asignado.', 'ok') } catch (e) { toast((e as Error).message, 'error') } }}>Dar acceso</button></div></section>
    </div>)
}
