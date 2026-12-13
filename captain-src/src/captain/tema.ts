import type { Tema } from '../lib/types'

const PERMITIDAS = ['Montserrat', 'Poppins', 'Bricolage Grotesque', 'Hanken Grotesk']
const FUENTE = (n?: string) => `"${PERMITIDAS.includes(n ?? '') ? n : 'Poppins'}", system-ui, sans-serif`

/** Aplica la plantilla visual: solo cambia variables CSS, nunca la lógica. */
export function aplicarTema(t: Tema | undefined) {
  if (!t) return
  document.documentElement.dataset.cx = t.id === 'admin' ? 'admin' : 'evento'
  const r = document.documentElement.style
  const c = t.colores ?? {}
  const m: Record<string, string | undefined> = {
    '--bg': c.fondo, '--surface': c.superficie, '--ink': c.texto, '--muted': c.tenue,
    '--primary': c.primario, '--accent': c.acento, '--on-primary': c.sobre_primario,
  }
  Object.entries(m).forEach(([k, v]) => v && r.setProperty(k, v))
  r.setProperty('--surface2', 'color-mix(in srgb, var(--surface) 90%, var(--ink))')
  r.setProperty('--line', 'color-mix(in srgb, var(--ink) 14%, transparent)')
  r.setProperty('--f-titulos', FUENTE(t.fuentes?.titulos)); r.setProperty('--f-texto', FUENTE(t.fuentes?.texto))
  r.setProperty('--glow', String((t.animacion as { intensidad?: number })?.intensidad ?? 1))
  // el color de la barra del navegador acompaña a la plantilla
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', c.fondo ?? '#0b0a08')
}
