import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon } from '../ui/Icon'
import { useToast } from '../ui/bits'
import { Confirmar, Dialogo, type EventoFila } from './comun'
import { descargar, descargarTexto, pad2, pdfTarjetas, qrSvg, tarjetaPng, urlCapitan, type TarjetaDatos } from './qr'
import { llamar, ok, supa } from './supa'

interface Mesa { id: string; table_number: number; captain_name: string | null; team_name: string | null; status: string; first_access_at: string | null; accepted_at: string | null }
const COLORES_DEF = { fondo: '#0b0a08', superficie: '#17140f', texto: '#f6ecd6', tenue: '#a89a7c', primario: '#d4af37', acento: '#f1dfae', sobre_primario: '#17110a' }

export function MesasQR({ ev }: { ev: EventoFila }) {
  const toast = useToast()
  const [mesas, setMesas] = useState<Mesa[] | null>(null)
  const [colores, setColores] = useState<typeof COLORES_DEF>(COLORES_DEF)
  // Los tokens solo existen en claro en el momento de generarlos (en la base queda el hash).
  // Se guardan en la pestaña (sessionStorage) para poder imprimir sin perderlos si se actualiza la página.
  const clave = `cx.tok.${ev.id}`
  const [tokens, setTokens] = useState<Record<number, string>>(() => { try { return JSON.parse(sessionStorage.getItem(clave) ?? '{}') } catch { return {} } })
  const [dlg, setDlg] = useState<null | { t: 'todas' } | { t: 'una'; mesa: number } | { t: 'revocar'; mesa: number }>(null)
  const [ocupado, setOcupado] = useState('')

  const cargar = useCallback(async () => {
    setMesas(ok(await supa.from('cx_teams').select('id,table_number,captain_name,team_name,status,first_access_at,accepted_at').eq('event_id', ev.id).order('table_number')) as Mesa[])
  }, [ev.id])
  useEffect(() => { cargar().catch((e) => toast(e.message, 'error')) }, [cargar])  // eslint-disable-line
  useEffect(() => { if (ev.theme_id) supa.from('cx_themes').select('colors').eq('id', ev.theme_id).single().then(({ data }) => data && setColores({ ...COLORES_DEF, ...(data.colors as object) })) }, [ev.theme_id])
  const guardarTokens = (t: Record<number, string>) => { setTokens(t); try { sessionStorage.setItem(clave, JSON.stringify(t)) } catch { /* sin espacio */ } }

  const datos = useMemo(() => (m: Mesa): TarjetaDatos | null => tokens[m.table_number] ? ({
    url: urlCapitan(ev.slug, m.table_number, tokens[m.table_number]), mesa: m.table_number, evento: ev.name, homenajeado: ev.honoree, colores, textos: ev.settings.tarjeta,
  }) : null, [tokens, ev, colores])

  const generar = async (mesa?: number) => {
    setOcupado('gen'); setDlg(null)
    try {
      const r = await llamar<{ mesa: number; token: string }[]>('cx_generar_tokens', { p_event: ev.id, p_mesas: mesa ? [mesa] : null })
      guardarTokens({ ...(mesa ? tokens : {}), ...Object.fromEntries(r.map((x) => [x.mesa, x.token])) })
      toast(mesa ? `QR de la mesa ${mesa} generado.` : `${r.length} códigos QR generados. Descargalos ahora.`, 'ok')
    } catch (e) { toast((e as Error).message, 'error') }
    setOcupado('')
  }
  const todas = (mesas ?? []).map(datos).filter(Boolean) as TarjetaDatos[]
  const pdf = async () => { setOcupado('pdf'); try { descargar(`qr-${ev.slug}.pdf`, await pdfTarjetas(todas)) } catch { toast('No pudimos armar el PDF.', 'error') } setOcupado('') }
  const nombre = async (m: Mesa, v: string) => { v = v.trim(); if (v === (m.captain_name ?? '')) return; try { ok(await supa.from('cx_teams').update({ captain_name: v || null }).eq('id', m.id).select('id')); toast('Guardado.', 'ok'); cargar() } catch (e) { toast((e as Error).message, 'error') } }
  const copiar = async (m: Mesa) => { const d = datos(m); if (d) { try { await navigator.clipboard.writeText(d.url); toast('Enlace copiado.', 'ok') } catch { toast(d.url, 'info') } } }

  if (!mesas) return <div className="skeleton h-64" />
  const hay = Object.keys(tokens).length > 0
  return (
    <div className="space-y-5">
      <div className="card space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto"><h2 className="font-display text-lg font-bold">Códigos QR de las mesas</h2>
            <p className="text-xs text-muted">Cada mesa tiene un código único. Por seguridad, <b>el código solo se ve al generarlo</b>: descargalo en el momento.</p></div>
          <button className="btn btn-primary" disabled={ocupado !== ''} onClick={() => setDlg({ t: 'todas' })}><Icon n="qr" size={18} /> {hay ? 'Regenerar todos' : 'Generar los QR'}</button>
          {todas.length > 0 && <button className="btn btn-ghost" disabled={ocupado !== ''} onClick={pdf}><Icon n="download" size={18} /> {ocupado === 'pdf' ? 'Armando…' : `PDF A4 (${todas.length})`}</button>}
        </div>
        {hay && <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-200">Si cerrás esta pestaña ya no podrás volver a ver estos códigos: tendrías que regenerarlos (y los impresos dejan de funcionar).</p>}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm"><thead><tr className="border-b border-line text-left text-[10px] uppercase tracking-wider text-muted"><th className="p-3">Mesa</th><th className="p-3">Capitán</th><th className="p-3">Estado</th><th className="p-3 text-right">QR</th></tr></thead>
          <tbody>{mesas.map((m) => { const d = datos(m); return (
            <tr key={m.id} className="border-b border-line last:border-0">
              <td className="p-3 font-display font-bold">{pad2(m.table_number)}</td>
              <td className="p-3"><input className="input !py-2" defaultValue={m.captain_name ?? ''} maxLength={60} placeholder="Nombre del capitán" aria-label={`Capitán de la mesa ${m.table_number}`} onBlur={(e) => nombre(m, e.target.value)} /></td>
              <td className="p-3 text-xs text-muted">{m.team_name ? <b className="text-ink">{m.team_name}</b> : m.accepted_at ? 'Aceptó la misión' : m.first_access_at ? 'Entró' : 'Sin ingresar'}</td>
              <td className="p-3"><div className="flex items-center justify-end gap-1.5">
                {d && (<><Mini t="Tarjeta PNG" ic="download" f={async () => descargar(`mesa-${pad2(m.table_number)}-${ev.slug}.png`, await tarjetaPng(d))} />
                  <Mini t="QR en SVG" ic="qr" f={async () => descargarTexto(`qr-mesa-${pad2(m.table_number)}.svg`, await qrSvg(d.url))} /><Mini t="Copiar enlace" ic="list" f={() => copiar(m)} /></>)}
                <Mini t={d ? 'Regenerar' : 'Generar'} ic="plus" f={() => setDlg({ t: 'una', mesa: m.table_number })} /><Mini t="Revocar acceso" ic="x" f={() => setDlg({ t: 'revocar', mesa: m.table_number })} /></div></td>
            </tr>) })}</tbody></table>
      </div>

      <Dialogo abierto={dlg?.t === 'todas'} onCerrar={() => setDlg(null)} titulo="Generar los QR">
        <Confirmar texto={hay || mesas.some((m) => m.first_access_at) ? 'Los códigos anteriores dejan de funcionar y las sesiones abiertas se cierran. ¿Generar códigos nuevos para todas las mesas?' : 'Se genera un código único por mesa. Después podés bajar el PDF para imprimir.'} onNo={() => setDlg(null)} onSi={() => generar()} si="Generar" />
      </Dialogo>
      <Dialogo abierto={dlg?.t === 'una'} onCerrar={() => setDlg(null)} titulo="Regenerar el QR">
        <Confirmar texto="El código anterior de esta mesa deja de funcionar. ¿Generar uno nuevo?" onNo={() => setDlg(null)} onSi={() => dlg?.t === 'una' && generar(dlg.mesa)} si="Generar" />
      </Dialogo>
      <Dialogo abierto={dlg?.t === 'revocar'} onCerrar={() => setDlg(null)} titulo="Revocar el acceso">
        <Confirmar peligro texto="El QR de esta mesa deja de funcionar y se cierra la sesión del capitán. Podés generar uno nuevo cuando quieras." onNo={() => setDlg(null)} si="Revocar"
          onSi={async () => { if (dlg?.t !== 'revocar') return; try { await llamar('cx_revocar_acceso', { p_event: ev.id, p_mesa: dlg.mesa }); const t = { ...tokens }; delete t[dlg.mesa]; guardarTokens(t); toast('Acceso revocado.', 'ok') } catch (e) { toast((e as Error).message, 'error') } setDlg(null) }} />
      </Dialogo>
    </div>)
}
const Mini = ({ t, ic, f }: { t: string; ic: string; f: () => void }) => <button title={t} aria-label={t} onClick={f} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted hover:text-primary"><Icon n={ic} size={16} /></button>
