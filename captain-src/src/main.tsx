import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import { CapitanApp } from './captain/App'
import { useRuta } from './lib/router'
import { Cargando, Pantalla, ToastProvider } from './ui/bits'

// El panel de administración (con Supabase Auth, QR y PDF) se baja aparte: los capitanes no lo cargan.
const AdminApp = lazy(() => import('./admin/AdminApp'))

function Raiz() {
  const r = useRuta()
  if (r[0] === 'admin') return <Suspense fallback={<Cargando />}><AdminApp /></Suspense>
  if (r[0] === 'muestra' && r.length === 1) return <ToastProvider><CapitanApp key="muestra/7" slug="muestra" mesa="7" token="muestra" /></ToastProvider>
  if (r.length >= 3 && r[1] === 'm') return <ToastProvider><CapitanApp key={`${r[0]}/${r[2]}`} slug={r[0]} mesa={r[2]} token={r[3]} /></ToastProvider>
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center" style={{ background: '#F5F8FC', color: '#0C1A33', fontFamily: 'var(--f-texto)' }}>
      <div className="max-w-sm">
        <img src="/iconos/logo-azul.svg" alt="Click Eterno" className="mx-auto mb-8 h-20" />
        <h1 className="marca-titulo text-5xl" style={{ color: '#1F4A8A' }}>Captain <em>experience</em></h1>
        <p className="mt-4 text-lg font-medium">Tu mesa. Tu equipo. Tu misión.</p>
        <p className="mt-8 text-sm" style={{ color: '#4A5B78' }}>Escaneá el código QR que está en tu mesa para empezar.</p>
      </div>
    </div>)
}
createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={<Cargando />}><Raiz /></Suspense></StrictMode>)
