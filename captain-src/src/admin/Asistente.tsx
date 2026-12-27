import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { ir } from '../lib/router'
import { Icon } from '../ui/Icon'
import { useToast } from '../ui/bits'
import { Campo, Interruptor, TIPOS_EVENTO, slugDe } from './comun'
import { llamar, ok, supa } from './supa'

interface Paquete { id: string; name: string; features: Record<string, boolean> }
interface TemaFila { id: string; name: string; reveal: string; colors: Record<string, string> }
interface Plantilla { id: string; title: string; category: string; response_type: string; difficulty: string; default_points: number }
const CATS: Record<string, string> = { fotografica: 'Fotográficas', musical: 'Musicales', secreta: 'Secretas', emotiva: 'Emotivas', grupal: 'Grupales' }
const REV: Record<string, string> = { sobre: 'Sobre cerrado', caja: 'Caja fuerte', credencial: 'Credencial secreta', tarjeta: 'Tarjeta misteriosa' }
const PASOS = ['Datos', 'Estilo', 'Mesas', 'Misiones', 'Revisar']

/** Asistente paso a paso para crear un evento (solo superadmin; el servidor lo vuelve a verificar). */
export function Asistente() {
  const toast = useToast()
  const [paso, setPaso] = useState(0)
  const [d, setD] = useState({ nombre: '', homenajeado: '', slug: '', slugManual: false, tipo: 'quince', fecha: '', paquete: 'live', tema: 'luxury', mesas: 10, capitanes: '', ranking: 'siempre' })
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [paquetes, setPaquetes] = useState<Paquete[]>([]), [temas, setTemas] = useState<TemaFila[]>([]), [plant, setPlant] = useState<Plantilla[]>([])
  const [creando, setCreando] = useState(false)
  const set = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }))

  useEffect(() => {
    Promise.all([supa.from('cx_packages').select('id,name,features').eq('active', true).order('id'), supa.from('cx_themes').select('id,name,reveal,colors').eq('active', true),
      supa.from('cx_mission_templates').select('id,title,category,response_type,difficulty,default_points').eq('active', true).order('category')])
      .then(([a, b, c]) => { setPaquetes(ok(a) as Paquete[]); setTemas(ok(b) as TemaFila[]); const p = ok(c) as Plantilla[]; setPlant(p); setSel(new Set(p.filter((x) => x.difficulty !== 'dificil').map((x) => x.id))) })
      .catch((e) => toast(e.message, 'error'))
  }, [])  // eslint-disable-line

  const capis = useMemo(() => d.capitanes.split('\n').map((x) => x.trim()).filter(Boolean), [d.capitanes])
  const validoPaso = [
    d.nombre.trim().length >= 2 && /^[a-z0-9][a-z0-9-]{2,39}$/.test(d.slug),
    !!d.paquete && !!d.tema, d.mesas >= 1 && d.mesas <= 200 && capis.length <= d.mesas, true, true,
  ]
  const grupos = useMemo(() => Object.keys(CATS).map((c) => [c, plant.filter((p) => p.category === c)] as const), [plant])

  const crear = async () => {
    setCreando(true)
    try {
      const id = await llamar<string>('cx_crear_evento', { p_slug: d.slug, p_nombre: d.nombre.trim(), p_homenajeado: d.homenajeado.trim() || null, p_tipo: d.tipo, p_fecha: d.fecha || null, p_paquete: d.paquete, p_tema: d.tema, p_mesas: d.mesas, p_ajustes: { ranking_mode: d.ranking } })
      // nombres de los capitanes (opcional)
      await Promise.all(capis.map((n, i) => supa.from('cx_teams').update({ captain_name: n.slice(0, 60) }).eq('event_id', id).eq('table_number', i + 1)))
      if (sel.size) await llamar('cx_agregar_misiones', { p_event: id, p_plantillas: [...sel], p_publicar: true })
      await llamar('cx_set_estado', { p_event: id, p_estado: 'programado' })
      toast('Evento creado. Ahora generá los códigos QR.', 'ok')
      ir('admin', 'e', id, 'mesas')
    } catch (e) { toast((e as Error).message, 'error'); setCreando(false); if (/ya existe/i.test((e as Error).message)) setPaso(0) }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <button className="mb-4 flex items-center gap-1 text-sm text-muted" onClick={() => ir('admin')}><Icon n="chevron" size={14} className="rotate-180" /> Eventos</button>
      <h1 className="mb-6 font-display text-2xl font-extrabold">Nuevo evento</h1>
      <ol className="mb-8 flex items-center gap-2" aria-label="Pasos">{PASOS.map((p, i) => (
        <li key={p} className="flex flex-1 flex-col items-center gap-1.5"><span className={`h-1.5 w-full rounded-full ${i <= paso ? 'bg-primary' : 'bg-surface2'}`} /><span className={`text-[10px] font-bold uppercase tracking-wider ${i === paso ? 'text-primary' : 'text-muted'}`}>{p}</span></li>))}</ol>

      <motion.div key={paso} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="card space-y-5 p-6">
        {paso === 0 && (<>
          <Campo t="Nombre del evento"><input className="input" value={d.nombre} maxLength={120} onChange={(e) => set({ nombre: e.target.value, ...(d.slugManual ? {} : { slug: slugDe(e.target.value) }) })} placeholder="XV de Sofía" /></Campo>
          <Campo t="Homenajeado/a" ayuda="Aparece en la tarjeta y en la pantalla."><input className="input" value={d.homenajeado} maxLength={120} onChange={(e) => set({ homenajeado: e.target.value })} placeholder="Sofía" /></Campo>
          <Campo t="Dirección del evento" ayuda={`Va en el enlace: clicketerno.com.ar/captain/#/${d.slug || '…'}/m/…`}><input className="input" value={d.slug} maxLength={40} onChange={(e) => set({ slug: slugDe(e.target.value), slugManual: true })} placeholder="sofia-xv" /></Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo t="Tipo"><select className="input" value={d.tipo} onChange={(e) => set({ tipo: e.target.value })}>{TIPOS_EVENTO.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Campo>
            <Campo t="Fecha"><input className="input" type="date" value={d.fecha} onChange={(e) => set({ fecha: e.target.value })} /></Campo>
          </div>
        </>)}
        {paso === 1 && (<>
          <div><span className="label">Paquete</span><div className="mt-2 grid gap-3 sm:grid-cols-3">{paquetes.map((p) => (
            <button key={p.id} type="button" onClick={() => set({ paquete: p.id })} aria-pressed={d.paquete === p.id} className={`rounded-xl border-2 p-4 text-left ${d.paquete === p.id ? 'border-primary bg-primary/10' : 'border-line'}`}>
              <b className="font-display">{p.name}</b><span className="mt-1 block text-xs text-muted">{Object.values(p.features).filter(Boolean).length} funciones</span></button>))}</div></div>
          <div><span className="label">Plantilla visual</span><div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">{temas.map((t) => (
            <button key={t.id} type="button" onClick={() => set({ tema: t.id })} aria-pressed={d.tema === t.id} className={`overflow-hidden rounded-xl border-2 text-left ${d.tema === t.id ? 'border-primary' : 'border-line'}`}>
              <span className="block h-16" style={{ background: `linear-gradient(135deg, ${t.colors.fondo}, ${t.colors.superficie} 55%, ${t.colors.primario})` }} />
              <span className="block p-3"><b className="block text-sm">{t.name}</b><span className="text-[11px] text-muted">{REV[t.reveal]}</span></span></button>))}</div></div>
          <Campo t="Ranking"><select className="input" value={d.ranking} onChange={(e) => set({ ranking: e.target.value })}>
            <option value="siempre">Visible durante todo el evento</option><option value="dj">Visible cuando lo active el DJ</option><option value="oculto">Oculto hasta la premiación final</option></select></Campo>
        </>)}
        {paso === 2 && (<>
          <Campo t="Cantidad de mesas"><input className="input" type="number" min={1} max={200} value={d.mesas} onChange={(e) => set({ mesas: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })} /></Campo>
          <Campo t="Capitanes (opcional)" ayuda={`Un nombre por línea, en orden de mesa (mesa 1, mesa 2…). ${capis.length} cargados.`}>
            <textarea className="input h-44 resize-none" value={d.capitanes} onChange={(e) => set({ capitanes: e.target.value })} placeholder={'Martín\nLucía\nJavier'} /></Campo>
          {capis.length > d.mesas && <p className="text-sm text-red-300">Cargaste más capitanes que mesas.</p>}
        </>)}
        {paso === 3 && (<>
          <div className="flex items-center justify-between"><p className="text-sm text-muted">{sel.size} misiones elegidas. Después podés editarlas o sumar otras.</p>
            <button className="text-xs font-bold text-primary" onClick={() => setSel(sel.size ? new Set() : new Set(plant.map((p) => p.id)))}>{sel.size ? 'Quitar todas' : 'Elegir todas'}</button></div>
          <div className="max-h-[26rem] space-y-5 overflow-y-auto pr-1">{grupos.map(([c, ps]) => (
            <div key={c}><h3 className="label mb-2">{CATS[c]}</h3><div className="space-y-1.5">{ps.map((p) => (
              <button key={p.id} type="button" role="checkbox" aria-checked={sel.has(p.id)} onClick={() => { const n = new Set(sel); n.has(p.id) ? n.delete(p.id) : n.add(p.id); setSel(n) }}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm ${sel.has(p.id) ? 'border-primary bg-primary/10' : 'border-line'}`}>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${sel.has(p.id) ? 'border-primary bg-primary text-onprimary' : 'border-line'}`}>{sel.has(p.id) && <Icon n="check" size={13} />}</span>
                <span className="flex-1">{p.title}</span><span className="text-xs text-muted">{p.default_points} pts</span></button>))}</div></div>))}</div>
        </>)}
        {paso === 4 && (
          <dl className="space-y-3 text-sm">
            {[['Evento', `${d.nombre} (${d.slug})`], ['Homenajeado/a', d.homenajeado || '—'], ['Fecha', d.fecha || 'Sin definir'], ['Paquete', paquetes.find((p) => p.id === d.paquete)?.name ?? d.paquete],
              ['Plantilla', temas.find((t) => t.id === d.tema)?.name ?? d.tema], ['Mesas', `${d.mesas} (${capis.length} con capitán)`], ['Misiones', String(sel.size)]].map(([a, b]) => (
              <div key={a} className="flex justify-between gap-4 border-b border-line pb-2"><dt className="text-muted">{a}</dt><dd className="text-right font-semibold">{b}</dd></div>))}
            <Interruptor valor onCambio={() => {}} t="Se crea como «Programado»" d="Los capitanes podrán entrar con su QR; las misiones se habilitan cuando el animador inicie el evento." />
          </dl>)}
      </motion.div>

      <div className="mt-6 flex gap-3">
        {paso > 0 && <button className="btn btn-ghost" onClick={() => setPaso(paso - 1)} disabled={creando}>Atrás</button>}
        <button className="btn btn-primary flex-1" disabled={!validoPaso[paso] || creando} onClick={() => (paso < PASOS.length - 1 ? setPaso(paso + 1) : crear())}>
          {creando ? 'Creando…' : paso < PASOS.length - 1 ? 'Siguiente' : 'Crear evento'}</button>
      </div>
    </div>)
}
