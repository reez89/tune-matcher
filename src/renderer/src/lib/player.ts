export function formatTime(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return '0:00'
  const s = Math.floor(sec)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

/** Secondi corrispondenti alla posizione orizzontale del puntatore su una barra. */
export function seekFromPointer(clientX: number, left: number, width: number, duration: number): number {
  if (!(width > 0) || !(duration > 0)) return 0
  return clamp((clientX - left) / width, 0, 1) * duration
}

/** Posizione dopo uno skip relativo, limitata a [0, duration]. */
export function skipPosition(position: number, delta: number, duration: number): number {
  return clamp(position + delta, 0, duration > 0 ? duration : Math.max(0, position + delta))
}
