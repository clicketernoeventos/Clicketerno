import type { SVGProps } from 'react'

/** Iconos dibujados a mano (trazo de 24x24). Sin librerías ni CDN: la CSP del sitio no los deja. */
export const ICONOS: Record<string, string> = {
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  camera: 'M4 8h3l1.5-2h7L17 8h3v11H4z M12 16.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4',
  sparkles: 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z',
  users: 'M9 11a3 3 0 100-6 3 3 0 000 6 M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M17 11a2.5 2.5 0 100-5 M16 14.2c2.8.3 5 2.6 5 5.8',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18 M12 7v5l3 2',
  smile: 'M12 21a9 9 0 100-18 9 9 0 000 18 M8.5 14c.9 1.4 2.1 2 3.5 2s2.6-.6 3.5-2 M9 10h.01 M15 10h.01',
  music: 'M9 18V6l10-2v12 M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0 M19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0',
  video: 'M3 7h12v10H3z M15 11l6-3v8l-6-3',
  mic: 'M12 14a3 3 0 003-3V6a3 3 0 00-6 0v5a3 3 0 003 3 M6 11a6 6 0 0012 0 M12 17v4',
  key: 'M8 15a4 4 0 110-8 4 4 0 010 8 M11 12l9 9 M16 17l2-2 M19 20l2-2',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14 M16 16l5 5',
  puzzle: 'M10 4a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4h-4v-2a2 2 0 10-4 0v2H6v-4H4a2 2 0 110-4h2V6h4z',
  lock: 'M6 11h12v9H6z M8 11V8a4 4 0 018 0v3',
  mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
  message: 'M4 5h16v11H9l-5 4z',
  megaphone: 'M3 10v4h3l8 4V6L6 10z M18 9a4 4 0 010 6',
  hand: 'M8 12V6a1.5 1.5 0 013 0v5 M11 11V4.5a1.5 1.5 0 013 0V11 M14 11V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7-3 0-4.5-2-6-5l-1.5-3a1.5 1.5 0 012.5-1.5L8 14',
  book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z M4 19a2 2 0 012-2h13',
  trophy: 'M7 4h10v5a5 5 0 01-10 0z M7 6H4v2a3 3 0 003 3 M17 6h3v2a3 3 0 01-3 3 M12 14v4 M8 20h8',
  rocket: 'M12 3c3 2 5 5.5 5 9l-2 3H9l-2-3c0-3.5 2-7 5-9z M12 9.5h.01 M9 15l-2 4 M15 15l2 4 M10.5 18h3',
  crown: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z',
  bolt: 'M13 2L5 14h6l-1 8 8-12h-6z',
  flame: 'M12 22c4 0 7-2.8 7-6.7 0-3.5-2.4-5.3-3.6-8.3-.6 1.8-1.6 2.6-2.9 3C12.7 6.6 12 4.5 10.5 3 10.5 7 5 9 5 15.3 5 19.2 8 22 12 22z',
  diamond: 'M6 4h12l4 6-10 11L2 10z M2 10h20 M9 4l3 17 M15 4l-3 17',
  shield: 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z',
  moon: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18 M12 17a5 5 0 100-10 5 5 0 000 10 M12 13a1 1 0 100-2 1 1 0 000 2',
  anchor: 'M12 7a2.5 2.5 0 100-5 2.5 2.5 0 000 5 M12 7v15 M5 13H3a9 9 0 0018 0h-2 M8 11h8',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 100-6 3 3 0 000 6',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4z M10 20a2 2 0 004 0',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  list: 'M9 6h11 M9 12h11 M9 18h11 M4 6h.01 M4 12h.01 M4 18h.01',
  gamepad: 'M6 8h12a4 4 0 014 4v2a3 3 0 01-5 2l-1.5-2h-5L9 16a3 3 0 01-5-2v-2a4 4 0 014-4z M8 12h3 M9.5 10.5v3 M15 12h.01 M17 11h.01',
  check: 'M5 12.5l4.5 4.5L19 7',
  x: 'M6 6l12 12 M18 6L6 18',
  upload: 'M12 16V4 M7 9l5-5 5 5 M4 20h16',
  chevron: 'M9 6l6 6-6 6',
  wifi: 'M2 9a15 15 0 0120 0 M5 12.5a10 10 0 0114 0 M8.5 16a5 5 0 017 0 M12 19.5h.01',
  sound: 'M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 010 6',
  mute: 'M4 9v6h4l5 4V5L8 9z M17 9l4 6 M21 9l-4 6',
  flag: 'M5 21V4 M5 4h12l-2 4 2 4H5',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  trash: 'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13',
  download: 'M12 4v12 M7 11l5 5 5-5 M4 20h16',
  plus: 'M12 5v14 M5 12h14',
  qr: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 14h2v2h-2z M14 18h2v2h-2z M18 18h2v2h-2z',
  logout: 'M9 4H5v16h4 M16 8l4 4-4 4 M20 12H9',
  pause: 'M8 5v14 M16 5v14',
  play: 'M7 4l13 8-13 8z',
}
export const EMBLEMAS = ['rocket', 'crown', 'bolt', 'flame', 'star', 'diamond', 'shield', 'moon', 'sun', 'target', 'anchor', 'eye']

export function Icon({ n, size = 22, ...p }: { n: string; size?: number } & SVGProps<SVGSVGElement>) {
  const d = ICONOS[n] ?? ICONOS.star
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      <path d={d} />
    </svg>
  )
}

/** Emblema del equipo: círculo del color elegido con su figura. */
export function Emblema({ avatar, color, size = 48 }: { avatar: string | null; color: string | null; size?: number }) {
  const c = color ?? 'var(--primary)'
  return (
    <span style={{ width: size, height: size, background: `linear-gradient(145deg, ${c}, color-mix(in srgb, ${c} 55%, #000))`, boxShadow: `0 6px 20px -6px ${c}` }}
      className="inline-grid shrink-0 place-items-center rounded-full text-white">
      <Icon n={avatar ?? 'star'} size={Math.round(size * 0.52)} />
    </span>
  )
}
