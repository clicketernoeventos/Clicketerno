/** Efectos opcionales: vibración, sonido y confeti. Todo se apaga con "menos movimiento". */
export const menosMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

const K = 'cx.prefs'
export interface Prefs { sonido: boolean; vibracion: boolean }
// en la muestra el sonido arranca prendido: es parte de la experiencia
const sonidoBase = () => /^#\/muestra/.test(location.hash)
export const leerPrefs = (): Prefs => { try { return { sonido: sonidoBase(), vibracion: true, ...JSON.parse(localStorage.getItem(K) ?? '{}') } } catch { return { sonido: sonidoBase(), vibracion: true } } }
export const guardarPrefs = (p: Prefs) => { try { localStorage.setItem(K, JSON.stringify(p)) } catch { /* modo privado */ } }

export function vibrar(patron: number | number[] = 30) {
  if (!leerPrefs().vibracion || menosMovimiento()) return
  try { navigator.vibrate?.(patron) } catch { /* iOS no lo soporta */ }
}

let ctx: AudioContext | null = null
/** Sonidos sintetizados (sin archivos). Solo suenan si el usuario los activó y tocó la pantalla antes. */
export type Sonido = 'ok' | 'puntos' | 'alerta' | 'moneda' | 'nivel' | 'cofre' | 'golpe' | 'error'
export function sonar(tipo: Sonido = 'ok') {
  if (!leerPrefs().sonido) return
  try {
    ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)()
    const N: Record<Sonido, [number[], number, OscillatorType]> = {
      ok: [[660, 880], .09, 'sine'], puntos: [[523, 659, 784, 1046], .09, 'triangle'], alerta: [[440, 330], .12, 'sine'],
      moneda: [[988, 1319], .06, 'square'], nivel: [[523, 659, 784, 1046, 784, 1046, 1319], .11, 'triangle'],
      cofre: [[392, 523, 659, 784, 1046, 1319, 1568], .07, 'triangle'], golpe: [[140, 90], .05, 'sine'], error: [[300, 220], .13, 'sawtooth'],
    }
    const [notas, paso, forma] = N[tipo]
    notas.forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain()
      o.type = forma; o.frequency.value = f
      const t0 = ctx!.currentTime + i * paso
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(forma === 'square' || forma === 'sawtooth' ? 0.05 : 0.12, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25)
      o.connect(g).connect(ctx!.destination); o.start(t0); o.stop(t0 + 0.3)
    })
  } catch { /* sin audio */ }
}

/** Confeti en un canvas propio. Una sola ráfaga, sin dependencias. */
export function confeti(colores: string[], cantidad = 90, ox = .5, oy = .55, fuerza = 1) {
  if (menosMovimiento()) return
  const c = document.createElement('canvas')
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '9999' })
  const dpr = Math.min(devicePixelRatio || 1, 2)
  c.width = innerWidth * dpr; c.height = innerHeight * dpr
  document.body.appendChild(c)
  const g = c.getContext('2d')!; g.scale(dpr, dpr)
  const ps = Array.from({ length: cantidad }, (_, i) => ({
    x: innerWidth * ox + (Math.random() - .5) * 40, y: innerHeight * oy,
    vx: (Math.random() - .5) * 13 * fuerza, vy: -(Math.random() * 13 + 5) * fuerza, r: Math.random() * 6 + 3, a: Math.random() * 6, va: (Math.random() - .5) * .4,
    c: colores[i % colores.length],
  }))
  const t0 = performance.now()
  const paso = (t: number) => {
    const dt = t - t0
    g.clearRect(0, 0, innerWidth, innerHeight)
    ps.forEach((p) => { p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.a += p.va; p.vx *= .99
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.globalAlpha = Math.max(0, 1 - dt / 2600); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore() })
    if (dt < 2600) requestAnimationFrame(paso); else c.remove()
  }
  requestAnimationFrame(paso)
}

/** Fuegos artificiales: varias ráfagas en distintos puntos de la pantalla. */
export function fuegos(colores: string[], rafagas = 5) {
  if (menosMovimiento()) return
  for (let i = 0; i < rafagas; i++) setTimeout(() => {
    confeti(colores, 55, .2 + ((i * .37) % .6), .25 + ((i * .23) % .35), .9)
    if (i % 2 === 0) sonar('golpe')
  }, i * 320)
}
