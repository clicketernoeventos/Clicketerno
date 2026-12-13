import { motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { ir, useRuta } from '../lib/router'
import { Icon } from '../ui/Icon'
import { Cargando, useToast } from '../ui/bits'
import { Chip, type EventoFila } from './comun'
import { Ajustes } from './Ajustes'
import { MesasQR } from './MesasQR'
import { Misiones } from './Misiones'
import { Operacion } from './Operacion'
import { ok, supa } from './supa'


export function EventoVista({ id, esSuper }: { id: string; esSuper: boolean }) {
  const ruta = useRuta()
  const toast = useToast()
  const [ev, setEv] = useState<EventoFila | null>(null)
  const tab = (ruta[3] as string) || 'operacion'
  const recargar = useCallback(async () => {
    try { setEv(ok(await supa.from('cx_events').select('*').eq('id', id).single()) as EventoFila) } catch (e) { toast((e as Error).message, 'error') }
  }, [id])  // eslint-disable-line
  useEffect(() => { recargar() }, [recargar])
  if (!ev) return <Cargando />

  const tabs: [string, string, string][] = [['operacion', 'bolt', 'Operación'], ...(esSuper ? [['mesas', 'qr', 'Mesas y QR'], ['misiones', 'list', 'Misiones'], ['ajustes', 'edit', 'Ajustes']] as [string, string, string][] : [])]
  return (
    <div>
      <button className="mb-4 flex items-center gap-1 text-sm text-muted" onClick={() => ir('admin')}><Icon n="chevron" size={14} className="rotate-180" /> Eventos</button>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-extrabold">{ev.name}</h1><Chip estado={ev.status} />
        <ProbarCapitan ev={ev} />
      </div>
      <nav className="no-scrollbar -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-line px-4" aria-label="Secciones del evento">
        {tabs.map(([t, ic, n]) => (
          <button key={t} onClick={() => ir('admin', 'e', id, t)} aria-current={tab === t} className={`relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-semibold ${tab === t ? 'text-primary' : 'text-muted'}`}>
            <Icon n={ic} size={17} />{n}{tab === t && <motion.span layoutId="evtab" className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />}
          </button>))}
      </nav>
      {tab === 'operacion' && <Operacion ev={ev} esSuper={esSuper} onEstado={recargar} />}
      {tab === 'mesas' && esSuper && <MesasQR ev={ev} />}
      {tab === 'misiones' && esSuper && <Misiones ev={ev} />}
      {tab === 'ajustes' && esSuper && <Ajustes ev={ev} onGuardado={recargar} />}
    </div>)
}


/** Abre la mesa 1 con su código si los QR se generaron en esta pestaña; si no, lleva a generarlos. */
function ProbarCapitan({ ev }: { ev: EventoFila }) {
  const toast = useToast()
  const abrir = () => {
    let tok: Record<string, string> = {}
    try { tok = JSON.parse(sessionStorage.getItem(`cx.tok.${ev.id}`) ?? '{}') } catch { /* nada */ }
    const [mesa, t] = Object.entries(tok).sort((a, b) => Number(a[0]) - Number(b[0]))[0] ?? []
    if (t) { window.open(`/captain/#/${ev.slug}/m/${mesa}/${t}`, '_blank', 'noopener'); return }
    ir('admin', 'e', ev.id, 'mesas')
    toast('Para probar como capitán, primero generá los QR (o usá el enlace de una mesa que ya tengas).', 'info')
  }
  return <button className="ml-auto text-xs font-semibold text-primary underline" onClick={abrir}>Probar como capitán</button>
}
