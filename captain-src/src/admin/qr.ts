import QRCode from 'qrcode'

export interface TarjetaDatos {
  url: string; mesa: number; evento: string; homenajeado?: string | null
  colores: { fondo: string; superficie: string; texto: string; tenue: string; primario: string; acento: string; sobre_primario: string }
  textos?: { sello?: string; titulo?: string; linea?: string; instruccion?: string }
}

export const urlCapitan = (slug: string, mesa: number, token: string) => `${location.origin}/captain/#/${slug}/m/${mesa}/${token}`

export const qrSvg = (url: string) => QRCode.toString(url, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
export const qrPng = (url: string, px = 1024) => QRCode.toDataURL(url, { margin: 2, width: px, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })

export const pad2 = (n: number) => String(n).padStart(2, '0')

function envolver(g: CanvasRenderingContext2D, t: string, x: number, y: number, ancho: number, alto: number) {
  const pal = t.split(' '); let l = ''; let yy = y
  for (const p of pal) {
    const prueba = l ? l + ' ' + p : p
    if (g.measureText(prueba).width > ancho && l) { g.fillText(l, x, yy); l = p; yy += alto } else l = prueba
  }
  if (l) { g.fillText(l, x, yy); yy += alto }
  return yy
}

/** La tarjeta física de la mesa (1000 x 1400 px = 100 x 140 mm a 254 dpi) con la estética del evento. */
export async function dibujarTarjeta(d: TarjetaDatos): Promise<HTMLCanvasElement> {
  await Promise.all(['800 60px Poppins', '700 46px Poppins', '600 30px Montserrat', '700 30px Montserrat'].map((f) => document.fonts.load(f).catch(() => null)))
  const W = 1000, H = 1400, c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!, k = d.colores
  const fondo = g.createLinearGradient(0, 0, W, H); fondo.addColorStop(0, k.fondo); fondo.addColorStop(1, k.superficie)
  g.fillStyle = fondo; g.fillRect(0, 0, W, H)
  const halo = g.createRadialGradient(W / 2, 360, 20, W / 2, 360, 700); halo.addColorStop(0, k.primario + '55'); halo.addColorStop(1, 'transparent')
  g.fillStyle = halo; g.fillRect(0, 0, W, H)
  g.strokeStyle = k.primario; g.lineWidth = 6; g.strokeRect(40, 40, W - 80, H - 80)
  g.lineWidth = 2; g.globalAlpha = .5; g.strokeRect(58, 58, W - 116, H - 116); g.globalAlpha = 1
  g.textAlign = 'center'
  // sello
  g.save(); g.translate(W / 2, 150); g.rotate(-0.04)
  g.strokeStyle = k.primario; g.lineWidth = 5; g.strokeRect(-210, -48, 420, 96)
  g.fillStyle = k.primario; g.font = '800 54px Poppins, sans-serif'; g.fillText(d.textos?.sello ?? 'CONFIDENCIAL', 0, 20); g.restore()
  g.fillStyle = k.texto; g.font = '700 46px Poppins, sans-serif'
  let y = envolver(g, d.textos?.titulo ?? 'Te eligieron para una misión especial.', W / 2, 270, 760, 58)
  g.fillStyle = k.acento; g.font = '600 32px Montserrat, sans-serif'
  envolver(g, d.textos?.linea ?? 'Esta noche, tu mesa depende de vos.', W / 2, y + 14, 760, 42)
  // QR sobre blanco
  const qrPx = 480, qx = (W - qrPx) / 2, qy = 540
  const png = await qrPng(d.url, 960)
  const img = await new Promise<HTMLImageElement>((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = png })
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(qx - 28, qy - 28, qrPx + 56, qrPx + 56, 36); g.fill()
  g.drawImage(img, qx, qy, qrPx, qrPx)
  // mesa
  g.fillStyle = k.primario; g.font = '800 110px Poppins, sans-serif'; g.fillText(`MESA ${pad2(d.mesa)}`, W / 2, 1180)
  g.fillStyle = k.texto; g.font = '600 34px Montserrat, sans-serif'
  envolver(g, d.textos?.instruccion ?? 'Escaneá el código para descubrir tu misión.', W / 2, 1245, 760, 44)
  g.fillStyle = k.tenue; g.font = '600 22px Montserrat, sans-serif'
  g.fillText(`${d.evento.toUpperCase()}  ·  CAPTAIN EXPERIENCE by Click Eterno`, W / 2, 1345)
  return c
}

export const tarjetaPng = async (d: TarjetaDatos) => (await dibujarTarjeta(d)).toDataURL('image/png')

/** PDF A4 listo para imprimir: 4 tarjetas por hoja con marcas de corte. */
export async function pdfTarjetas(items: TarjetaDatos[]): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
  const w = 100, h = 140, x0 = (210 - 2 * w) / 2, y0 = (297 - 2 * h) / 2
  for (let i = 0; i < items.length; i++) {
    if (i > 0 && i % 4 === 0) pdf.addPage()
    const pos = i % 4, x = x0 + (pos % 2) * w, y = y0 + Math.floor(pos / 2) * h
    const cv = await dibujarTarjeta(items[i])
    pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', x, y, w, h)
    pdf.setDrawColor(160); pdf.setLineWidth(0.1)
    ;[[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([cx, cy]) => { pdf.line(cx - 4, cy, cx - 1, cy); pdf.line(cx + 1, cy, cx + 4, cy); pdf.line(cx, cy - 4, cx, cy - 1); pdf.line(cx, cy + 1, cx, cy + 4) })
  }
  return pdf.output('blob')
}

export function descargar(nombre: string, datos: string | Blob) {
  const a = document.createElement('a')
  const url = typeof datos === 'string' ? datos : URL.createObjectURL(datos)
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove()
  if (typeof datos !== 'string') setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export const descargarTexto = (nombre: string, txt: string, tipo = 'image/svg+xml') => descargar(nombre, new Blob([txt], { type: tipo }))
