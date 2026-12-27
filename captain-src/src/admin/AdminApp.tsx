import { motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { CONFIGURADO } from '../lib/config'
import { ir, useRuta } from '../lib/router'
import { Cargando, Pantalla, ToastProvider, useToast } from '../ui/bits'
import { Icon } from '../ui/Icon'
import { aplicarTema } from '../captain/tema'
import { Chip, TEMA_ADMIN } from './comun'
import { EventoVista } from './Evento'
import { Asistente } from './Asistente'
import { llamar, supa } from './supa'

interface Perfil { id: string; nombre: string; rol: string }
interface ResumenEvento { id: string; slug: string; nombre: string; estado: string; tipo: string; fecha: string | null; paquete: string; rol: string; mesas: number; activados: number; pendientes: number; fotos: number }

export default function AdminApp() {
  useEffect(() => { aplicarTema(TEMA_ADMIN); document.title = 'Administración · Captain Experience' }, [])
  if (!CONFIGURADO) return <Pantalla titulo="Falta configurar" texto="Completá captain/config.js con la dirección y la clave pública de Supabase." icono="key" />
  return <ToastProvider><Puerta /></ToastProvider>
}

function Puerta() {
  const [listo, setListo] = useState(false)
  const [sesion, setSesion] = useState<boolean>(false)
  useEffect(() => {
    supa.auth.getSession().then(({ data }) => { setSesion(!!data.session); setListo(true) })
    const { data } = supa.auth.onAuthStateChange((_e, s) => setSesion(!!s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (!listo) return <Cargando />
  return sesion ? <Panel /> : <Ingreso />
}

function Ingreso() {
  const [email, setEmail] = useState(''), [clave, setClave] = useState(''), [ocupado, setOcupado] = useState(false), [error, setError] = useState('')
  const entrar = async (e: React.FormEvent) => {
    e.preventDefault(); setOcupado(true); setError('')
    const { error } = await supa.auth.signInWithPassword({ email: email.trim(), password: clave })
    setOcupado(false)
    if (error) setError(/invalid|credentials/i.test(error.message) ? 'Email o contraseña incorrectos.' : 'No pudimos ingresar. Revisá la conexión.')
  }
  return (
    <div className="fondo grid min-h-dvh place-items-center p-6">
      <motion.form onSubmit={entrar} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card w-full max-w-sm space-y-5 p-7">
        <img src="/iconos/horizontal-blanco.svg" alt="Click Eterno" className="mx-auto h-8" />
        <div className="text-center"><h1 className="font-display text-xl font-extrabold">Captain Experience</h1><p className="text-xs text-muted">Acceso para organizadores y animadores</p></div>
        <label className="block"><span className="label">Email</span><input className="input mt-1.5" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block"><span className="label">Contraseña</span><input className="input mt-1.5" type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} /></label>
        {error && <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <button className="btn btn-primary w-full" disabled={ocupado}>{ocupado ? 'Ingresando…' : 'Ingresar'}</button>
      </motion.form>
    </div>)
}

function Panel() {
  const ruta = useRuta()           // ["admin"] | ["admin","nuevo"] | ["admin","e",id]
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const toast = useToast()
  useEffect(() => { llamar<Perfil>('cx_mi_perfil').then(setPerfil).catch((e) => toast(e.message, 'error')) }, [])  // eslint-disable-line
  if (!perfil) return <Cargando />
  const salir = async () => { await supa.auth.signOut(); try { sessionStorage.clear() } catch { /* nada */ } ir('admin') }
  const esSuper = perfil.rol === 'superadmin'
  return (
    <div className="fondo min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-xl safe-t">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <button onClick={() => ir('admin')} className="flex items-center gap-3"><img src="/iconos/horizontal-blanco.svg" alt="Click Eterno" className="h-6" /><span className="hidden font-display text-sm font-bold sm:block">Captain Experience</span></button>
          <span className="flex-1" />
          <span className="hidden text-xs text-muted sm:block">{perfil.nombre} · {esSuper ? 'Superadmin' : 'Equipo'}</span>
          <button onClick={salir} className="btn btn-ghost !min-h-10 !px-4" aria-label="Salir"><Icon n="logout" size={16} /></button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        {ruta[1] === 'nuevo' && esSuper ? <Asistente /> : ruta[1] === 'e' && ruta[2] ? <EventoVista id={ruta[2]} esSuper={esSuper} /> : <Eventos esSuper={esSuper} />}
      </main>
    </div>)
}

function Eventos({ esSuper }: { esSuper: boolean }) {
  const [lista, setLista] = useState<ResumenEvento[] | null>(null)
  const [error, setError] = useState('')
  const cargar = useCallback(() => llamar<ResumenEvento[]>('cx_mis_eventos').then(setLista).catch((e) => setError(e.message)), [])
  useEffect(() => { cargar() }, [cargar])
  if (error) return <p className="rounded-xl bg-red-500/10 p-4 text-red-300">{error}</p>
  if (!lista) return <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-24" />)}</div>
  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold">Eventos</h1>
        {esSuper && <button className="btn btn-primary" onClick={() => ir('admin', 'nuevo')}><Icon n="plus" size={18} /> Nuevo evento</button>}
      </div>
      {lista.length === 0 ? (
        <div className="card grid place-items-center gap-3 p-12 text-center"><Icon n="flag" size={40} className="text-primary" />
          <p className="font-display text-lg font-bold">{esSuper ? 'Todavía no creaste ningún evento' : 'Todavía no tenés eventos asignados'}</p>
          <p className="max-w-sm text-sm text-muted">{esSuper ? 'El asistente te guía paso a paso: datos, plantilla, mesas, misiones y códigos QR.' : 'Pedile a Click Eterno que te asigne un evento.'}</p></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">{lista.map((e, i) => (
          <motion.button key={e.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .05 }} onClick={() => ir('admin', 'e', e.id)} className="card p-5 text-left transition hover:border-primary">
            <div className="mb-3 flex items-start justify-between gap-3"><h2 className="font-display text-lg font-bold leading-tight">{e.nombre}</h2><Chip estado={e.estado} /></div>
            <p className="mb-4 text-xs text-muted">{e.fecha ? new Date(e.fecha + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sin fecha'} · {e.paquete ?? 'sin paquete'}</p>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-bg py-2"><b className="block font-display text-base">{e.activados}/{e.mesas}</b>capitanes</div>
              <div className={`rounded-lg py-2 ${e.pendientes ? 'bg-amber-500/15 text-amber-300' : 'bg-bg'}`}><b className="block font-display text-base">{e.pendientes}</b>por aprobar</div>
              <div className="rounded-lg bg-bg py-2"><b className="block font-display text-base">{e.fotos}</b>archivos</div>
            </div>
          </motion.button>))}</div>)}
    </div>)
}
