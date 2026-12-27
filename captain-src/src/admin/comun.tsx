import type { ReactNode } from 'react'
import type { Tema } from '../lib/types'
import { Hoja } from '../ui/bits'

export const TEMA_ADMIN: Tema = {
  id: 'admin', reveal: 'sobre',
  colores: { fondo: '#0C1A33', superficie: '#12264a', texto: '#F5F8FC', tenue: '#9fb3d1', primario: '#A8C8EA', acento: '#F7EFC6', sobre_primario: '#0C1A33' },
  fuentes: { titulos: 'Bricolage Grotesque', texto: 'Hanken Grotesk' }, animacion: { intensidad: 0.6 }, fondo: {},
}
export const ESTADOS: Record<string, string> = { borrador: 'Borrador', programado: 'Programado', activo: 'Activo', pausado: 'Pausado', finalizado: 'Finalizado', archivado: 'Archivado' }
export const COLOR_ESTADO: Record<string, string> = {
  borrador: 'bg-surface2 text-muted', programado: 'bg-sky-500/20 text-sky-300', activo: 'bg-emerald-500/20 text-emerald-300',
  pausado: 'bg-amber-500/20 text-amber-300', finalizado: 'bg-primary/20 text-primary', archivado: 'bg-surface2 text-muted',
}
export const Chip = ({ estado }: { estado: string }) => <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${COLOR_ESTADO[estado] ?? ''}`}>{ESTADOS[estado] ?? estado}</span>
export const TIPOS_EVENTO: [string, string][] = [['quince', '15 años'], ['boda', 'Boda'], ['cumple', 'Cumpleaños'], ['corporativo', 'Evento corporativo'], ['otro', 'Otro']]
export const TIPOS_RESPUESTA: [string, string][] = [
  ['foto', 'Fotografía'], ['video', 'Video'], ['texto', 'Texto'], ['opcion', 'Selección múltiple'], ['numero', 'Respuesta numérica'],
  ['codigo', 'Código secreto'], ['qr', 'Código de otro QR'], ['animador', 'Aprobación del animador'], ['confirmacion', 'Confirmación manual'],
]
export const slugDe = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)

export const Campo = ({ t, children, ayuda }: { t: string; children: ReactNode; ayuda?: string }) => (
  <label className="block"><span className="label">{t}</span><div className="mt-1.5">{children}</div>{ayuda && <span className="mt-1 block text-xs text-muted">{ayuda}</span>}</label>
)
export const Interruptor = ({ valor, onCambio, t, d }: { valor: boolean; onCambio: (v: boolean) => void; t: string; d?: string }) => (
  <button type="button" role="switch" aria-checked={valor} onClick={() => onCambio(!valor)} className="flex w-full items-center gap-4 rounded-xl border border-line bg-bg p-3 text-left">
    <span className="flex-1"><b className="block text-sm">{t}</b>{d && <span className="text-xs text-muted">{d}</span>}</span>
    <span className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 ${valor ? 'justify-end bg-primary' : 'justify-start bg-surface2'}`}><span className="h-5 w-5 rounded-full bg-white" /></span>
  </button>
)
export function Confirmar({ texto, onSi, onNo, peligro, si = 'Confirmar' }: { texto: string; onSi: () => void; onNo: () => void; peligro?: boolean; si?: string }) {
  return (
    <div className="space-y-5">
      <p className="text-[0.95rem]">{texto}</p>
      <div className="flex gap-3"><button className="btn btn-ghost flex-1" onClick={onNo}>Cancelar</button><button className={`btn flex-1 ${peligro ? 'btn-danger' : 'btn-primary'}`} onClick={onSi}>{si}</button></div>
    </div>)
}

export interface EventoFila {
  id: string; slug: string; name: string; honoree: string | null; event_type: string; event_date: string | null; status: string
  package_id: string | null; theme_id: string | null; settings: Record<string, any>; feature_overrides: Record<string, boolean>; retention_days: number; modes: string[]
}

export function Dialogo({ abierto, onCerrar, titulo, children }: { abierto: boolean; onCerrar: () => void; titulo: string; children: React.ReactNode }) {
  return <Hoja abierta={abierto} onCerrar={onCerrar} titulo={titulo}><h2 className="mb-4 font-display text-xl font-extrabold">{titulo}</h2>{children}</Hoja>
}

