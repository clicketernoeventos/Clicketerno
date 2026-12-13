import { useCallback, useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import { useToast } from '../ui/bits'
import { Campo, Dialogo, TIPOS_RESPUESTA, type EventoFila } from './comun'
import { llamar, ok, supa } from './supa'

interface M { id: string; title: string; description: string | null; icon: string | null; category: string; difficulty: string; points: number; response_type: string; validation_type: string; max_attempts: number; time_limit_seconds: number | null; unlock_at: string | null; expires_at: string | null; prereq_ids: string[]; table_numbers: number[] | null; settings: Record<string, any>; status: string; sort_order: number }
interface Plantilla { id: string; title: string; category: string; response_type: string; default_points: number }
const CATS = ['fotografica', 'musical', 'secreta', 'emotiva', 'grupal', 'sorpresa']
const aLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')

export function Misiones({ ev }: { ev: EventoFila }) {
  const toast = useToast()
  const [lista, setLista] = useState<M[] | null>(null)
  const [edit, setEdit] = useState<M | 'nueva' | null>(null)
  const [bib, setBib] = useState<Plantilla[] | null>(null)
  const [selBib, setSelBib] = useState<Set<string>>(new Set())
  const cargar = useCallback(async () => { setLista(ok(await supa.from('cx_missions').select('*').eq('event_id', ev.id).order('sort_order').order('created_at')) as M[]) }, [ev.id])
  useEffect(() => { cargar().catch((e) => toast(e.message, 'error')) }, [cargar])  // eslint-disable-line
  const estado = async (m: M, status: string) => { try { ok(await supa.from('cx_missions').update({ status }).eq('id', m.id).select('id')); cargar() } catch (e) { toast((e as Error).message, 'error') } }
  const abrirBib = async () => { setSelBib(new Set()); setBib(ok(await supa.from('cx_mission_templates').select('id,title,category,response_type,default_points').eq('active', true).order('category')) as Plantilla[]) }

  if (!lista) return <div className="skeleton h-64" />
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3"><h2 className="mr-auto font-display text-lg font-bold">{lista.length} misiones</h2>
        <button className="btn btn-ghost !min-h-11" onClick={abrirBib}><Icon n="book" size={16} /> Biblioteca</button>
        <button className="btn btn-primary !min-h-11" onClick={() => setEdit('nueva')}><Icon n="plus" size={16} /> Nueva misión</button></div>
      <ul className="space-y-2">{lista.map((m) => (
        <li key={m.id} className="card flex items-center gap-3 p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-bg text-primary"><Icon n={m.icon ?? 'star'} size={20} /></span>
          <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(m)}><b className="block truncate text-sm">{m.title}</b>
            <span className="text-xs text-muted">{TIPOS_RESPUESTA.find(([v]) => v === m.response_type)?.[1]} · {m.points} pts · {m.validation_type === 'auto' ? 'se corrige sola' : m.validation_type === 'operador' ? 'la aprueba el animador' : 'informativa'}</span></button>
          <select className="input !w-auto !py-2 text-xs" value={m.status} onChange={(e) => estado(m, e.target.value)} aria-label="Estado de la misión"><option value="borrador">Borrador</option><option value="publicada">Publicada</option><option value="cerrada">Cerrada</option></select>
        </li>))}</ul>
      {lista.length === 0 && <p className="card p-8 text-center text-sm text-muted">No hay misiones. Sumalas desde la biblioteca o creá una nueva.</p>}

      <Dialogo abierto={!!edit} onCerrar={() => setEdit(null)} titulo={edit === 'nueva' ? 'Nueva misión' : 'Editar misión'}>
        {edit && <Form key={edit === 'nueva' ? 'n' : edit.id} ev={ev} m={edit === 'nueva' ? null : edit} otras={lista} onListo={() => { setEdit(null); cargar() }} />}
      </Dialogo>
      <Dialogo abierto={!!bib} onCerrar={() => setBib(null)} titulo="Biblioteca de misiones">
        <div className="space-y-3"><div className="max-h-80 space-y-1.5 overflow-y-auto">{(bib ?? []).map((p) => (
          <button key={p.id} role="checkbox" aria-checked={selBib.has(p.id)} onClick={() => { const n = new Set(selBib); n.has(p.id) ? n.delete(p.id) : n.add(p.id); setSelBib(n) }}
            className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm ${selBib.has(p.id) ? 'border-primary bg-primary/10' : 'border-line'}`}><span className="flex-1">{p.title}</span><span className="text-xs text-muted">{p.default_points} pts</span></button>))}</div>
          <button className="btn btn-primary w-full" disabled={!selBib.size} onClick={async () => { try { await llamar('cx_agregar_misiones', { p_event: ev.id, p_plantillas: [...selBib], p_publicar: false }); toast(`${selBib.size} misiones agregadas como borrador.`, 'ok'); setBib(null); cargar() } catch (e) { toast((e as Error).message, 'error') } }}>Agregar {selBib.size || ''} al evento</button></div>
      </Dialogo>
    </div>)
}

function Form({ ev, m, otras, onListo }: { ev: EventoFila; m: M | null; otras: M[]; onListo: () => void }) {
  const toast = useToast()
  const [f, setF] = useState({
    title: m?.title ?? '', description: m?.description ?? '', category: m?.category ?? 'grupal', difficulty: m?.difficulty ?? 'facil', points: m?.points ?? 100,
    response_type: m?.response_type ?? 'foto', validation_type: m?.validation_type ?? 'operador', max_attempts: m?.max_attempts ?? 1, limite: m?.time_limit_seconds ? String(m.time_limit_seconds) : '',
    unlock_at: aLocal(m?.unlock_at ?? null), expires_at: aLocal(m?.expires_at ?? null), prereq: m?.prereq_ids?.[0] ?? '', status: m?.status ?? 'publicada',
    pregunta: m?.settings.pregunta ?? '', opciones: (m?.settings.opciones ?? ['', '', '', '']).join('\n'), pista: m?.settings.pista ?? '', clave: '', correcta: '0', tolerancia: '0',
  })
  const [ocupado, setOcupado] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const t = f.response_type
  const puedeAuto = ['opcion', 'numero', 'codigo', 'qr'].includes(t)
  const vt = puedeAuto || f.validation_type !== 'auto' ? f.validation_type : 'operador'
  const opciones = f.opciones.split('\n').map((x: string) => x.trim()).filter(Boolean)

  // la respuesta correcta vive aparte (solo el superadmin la ve): se carga al editar
  useEffect(() => { if (m && m.validation_type === 'auto') supa.from('cx_mission_keys').select('answer').eq('mission_id', m.id).maybeSingle().then(({ data }) => { const a = (data?.answer ?? {}) as any; set({ clave: a.valor != null ? String(a.valor) : '', correcta: String(a.correcta ?? 0), tolerancia: String(a.tolerancia ?? 0) }) }) }, [])  // eslint-disable-line

  const guardar = async () => {
    setOcupado(true)
    try {
      const settings: Record<string, unknown> = { ...(m?.settings ?? {}) }
      if (t === 'opcion') { settings.pregunta = f.pregunta; settings.opciones = opciones } else { delete settings.opciones; delete settings.pregunta }
      if (f.pista) settings.pista = f.pista; else delete settings.pista
      const fila = {
        event_id: ev.id, title: f.title.trim(), description: f.description.trim() || null, category: f.category, difficulty: f.difficulty, points: vt === 'ninguna' ? 0 : Number(f.points) || 0,
        response_type: t, validation_type: vt, max_attempts: Number(f.max_attempts) || 1, time_limit_seconds: f.limite ? Number(f.limite) : null,
        unlock_at: f.unlock_at ? new Date(f.unlock_at).toISOString() : null, expires_at: f.expires_at ? new Date(f.expires_at).toISOString() : null,
        prereq_ids: f.prereq ? [f.prereq] : [], settings, status: f.status, icon: m?.icon ?? ({ foto: 'camera', video: 'video', texto: 'message', opcion: 'puzzle', numero: 'search', codigo: 'key', qr: 'qr', animador: 'trophy', confirmacion: 'check' } as Record<string, string>)[t],
        ...(m ? {} : { sort_order: 1000 }),
      }
      const q = m ? supa.from('cx_missions').update(fila).eq('id', m.id).select('id').single() : supa.from('cx_missions').insert(fila).select('id').single()
      const id = (ok(await q) as { id: string }).id
      if (vt === 'auto') {
        const answer = t === 'opcion' ? { correcta: Number(f.correcta) } : t === 'numero' ? { valor: Number(f.clave), tolerancia: Number(f.tolerancia) || 0 } : { valor: f.clave.trim() }
        ok(await supa.from('cx_mission_keys').upsert({ mission_id: id, answer }).select('mission_id'))
      } else if (m) await supa.from('cx_mission_keys').delete().eq('mission_id', id)
      toast('Misión guardada.', 'ok'); onListo()
    } catch (e) { toast((e as Error).message, 'error'); setOcupado(false) }
  }
  const valida = f.title.trim().length >= 3 && (vt !== 'auto' || (t === 'opcion' ? opciones.length >= 2 && Number(f.correcta) < opciones.length : f.clave.trim() !== '')) && (t !== 'opcion' || opciones.length >= 2)
  return (
    <div className="space-y-4">
      <Campo t="Título"><input className="input" value={f.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} /></Campo>
      <Campo t="Consigna"><textarea className="input h-24 resize-none" value={f.description} maxLength={600} onChange={(e) => set({ description: e.target.value })} /></Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo t="Tipo de respuesta"><select className="input" value={t} onChange={(e) => set({ response_type: e.target.value })}>{TIPOS_RESPUESTA.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Campo>
        <Campo t="Validación"><select className="input" value={vt} onChange={(e) => set({ validation_type: e.target.value })}>
          {puedeAuto && <option value="auto">Automática (el servidor corrige)</option>}<option value="operador">La aprueba el animador</option><option value="ninguna">Informativa (sin puntos)</option></select></Campo>
        <Campo t="Puntos"><input className="input" type="number" min={0} max={5000} disabled={vt === 'ninguna'} value={vt === 'ninguna' ? 0 : f.points} onChange={(e) => set({ points: Number(e.target.value) })} /></Campo>
        <Campo t="Dificultad"><select className="input" value={f.difficulty} onChange={(e) => set({ difficulty: e.target.value })}><option value="facil">Fácil</option><option value="media">Intermedia</option><option value="dificil">Difícil</option></select></Campo>
        <Campo t="Categoría"><select className="input" value={f.category} onChange={(e) => set({ category: e.target.value })}>{CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select></Campo>
        <Campo t="Intentos máximos"><input className="input" type="number" min={1} max={20} value={f.max_attempts} onChange={(e) => set({ max_attempts: Number(e.target.value) })} /></Campo>
      </div>
      {t === 'opcion' && (<><Campo t="Pregunta"><input className="input" value={f.pregunta} onChange={(e) => set({ pregunta: e.target.value })} /></Campo>
        <Campo t="Opciones (una por línea)"><textarea className="input h-28 resize-none" value={f.opciones} onChange={(e) => set({ opciones: e.target.value })} /></Campo>
        {vt === 'auto' && <Campo t="Opción correcta"><select className="input" value={f.correcta} onChange={(e) => set({ correcta: e.target.value })}>{opciones.map((o: string, i: number) => <option key={i} value={i}>{String.fromCharCode(65 + i)} · {o}</option>)}</select></Campo>}</>)}
      {vt === 'auto' && t !== 'opcion' && <div className="grid grid-cols-2 gap-3"><Campo t={t === 'numero' ? 'Valor correcto' : 'Código correcto'} ayuda="Solo vos lo ves: nunca llega al teléfono de los capitanes."><input className="input" value={f.clave} onChange={(e) => set({ clave: e.target.value })} /></Campo>
        {t === 'numero' && <Campo t="Tolerancia (±)"><input className="input" type="number" min={0} value={f.tolerancia} onChange={(e) => set({ tolerancia: e.target.value })} /></Campo>}</div>}
      <Campo t="Pista (opcional)"><input className="input" value={f.pista} onChange={(e) => set({ pista: e.target.value })} /></Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo t="Se desbloquea (opcional)"><input className="input" type="datetime-local" value={f.unlock_at} onChange={(e) => set({ unlock_at: e.target.value })} /></Campo>
        <Campo t="Vence (opcional)"><input className="input" type="datetime-local" value={f.expires_at} onChange={(e) => set({ expires_at: e.target.value })} /></Campo>
        <Campo t="Tiempo límite (segundos)"><input className="input" type="number" min={10} value={f.limite} placeholder="Sin límite" onChange={(e) => set({ limite: e.target.value })} /></Campo>
        <Campo t="Requiere haber completado"><select className="input" value={f.prereq} onChange={(e) => set({ prereq: e.target.value })}><option value="">Nada (disponible)</option>{otras.filter((o) => o.id !== m?.id).map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select></Campo>
      </div>
      <button className="btn btn-primary w-full" disabled={!valida || ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar misión'}</button>
    </div>)
}
