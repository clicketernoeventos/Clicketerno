import { SUPABASE_KEY, SUPABASE_URL } from './config'

/** Tipo REAL del archivo según sus primeros bytes (no confiar en la extensión ni en lo que declara el teléfono). */
export async function detectarTipo(f: Blob): Promise<string | null> {
  const b = new Uint8Array(await f.slice(0, 16).arrayBuffer())
  const hex = (n: number) => Array.from(b.slice(0, n)).map((x) => x.toString(16).padStart(2, '0')).join('')
  const txt = (a: number, z: number) => String.fromCharCode(...b.slice(a, z))
  if (hex(3) === 'ffd8ff') return 'image/jpeg'
  if (hex(8) === '89504e470d0a1a0a') return 'image/png'
  if (txt(0, 4) === 'RIFF' && txt(8, 12) === 'WEBP') return 'image/webp'
  if (txt(4, 8) === 'ftyp') {
    const marca = txt(8, 12)
    if (/^(heic|heix|hevc|mif1|msf1)/.test(marca)) return 'image/heic'   // iPhone: se convierte al comprimir
    return marca.startsWith('qt') ? 'video/quicktime' : 'video/mp4'
  }
  if (hex(4) === '1a45dfa3') return 'video/webm'
  return null
}

export async function sha256(f: Blob): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', await f.arrayBuffer())
  return Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('')
}

/** Achica la foto en el teléfono antes de subirla (máx. 1600 px, WebP o JPEG). */
export async function comprimirFoto(f: Blob, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(f).catch(() => null)
  if (!bmp) throw new Error('imagen_ilegible')
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k)
  const c = document.createElement('canvas'); c.width = w; c.height = h
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h); bmp.close?.()
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.82))
  if (blob && blob.type === 'image/webp') return blob
  const jpg = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85))
  if (!jpg) throw new Error('imagen_ilegible')
  return jpg
}

export function duracionVideo(f: Blob): Promise<number> {
  return new Promise((ok) => {
    const v = document.createElement('video'); const u = URL.createObjectURL(f)
    v.preload = 'metadata'; v.muted = true
    v.onloadedmetadata = () => { URL.revokeObjectURL(u); ok(v.duration || 0) }
    v.onerror = () => { URL.revokeObjectURL(u); ok(0) }
    v.src = u
  })
}

/** Sube a la ruta reservada, con barra de progreso y reintentos con espera creciente. */
export async function subirArchivo(ruta: string, f: Blob, mime: string, progreso: (p: number) => void, intentos = 4): Promise<boolean> {
  for (let i = 0; i < intentos; i++) {
    const r = await new Promise<number>((ok) => {
      const x = new XMLHttpRequest()
      x.open('POST', `${SUPABASE_URL}/storage/v1/object/cx-media/${ruta.split('/').map(encodeURIComponent).join('/')}`)
      x.setRequestHeader('apikey', SUPABASE_KEY); if (!SUPABASE_KEY.startsWith('sb_')) x.setRequestHeader('Authorization', `Bearer ${SUPABASE_KEY}`)
      x.setRequestHeader('Content-Type', mime); x.setRequestHeader('x-upsert', 'false'); x.setRequestHeader('cache-control', 'max-age=3600')
      x.upload.onprogress = (e) => e.lengthComputable && progreso(e.loaded / e.total)
      x.onload = () => ok(x.status); x.onerror = () => ok(0); x.ontimeout = () => ok(0); x.timeout = 120000
      x.send(f)
    })
    if (r >= 200 && r < 300) { progreso(1); return true }
    if (r === 409 || r === 400) return true   // ya existía de un intento anterior: el servidor lo confirma después
    if (r === 401 || r === 403) return false
    await new Promise((ok) => setTimeout(ok, 800 * 2 ** i))
  }
  return false
}
