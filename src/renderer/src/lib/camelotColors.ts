import type { CamelotKey } from '@shared/types'

export const CAMELOT_HUES = [
  '#E5484D', '#F76B15', '#F5A524', '#D4D03A', '#8DD23A', '#3DCB6B',
  '#2BC4A8', '#29B6E8', '#3B82F6', '#6366F1', '#A855F7', '#E855C4'
]

const PANEL = [0x17, 0x19, 0x21]

function mixWithPanel(hex: string, t: number): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const m = c.map((v, i) => Math.round(v * t + PANEL[i] * (1 - t)))
  return '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('')
}

/** B = tinta piena con testo scuro; A = stessa tinta più scura con testo chiaro. */
export function keyColor(key: CamelotKey): { bg: string; fg: string } {
  const n = parseInt(key, 10)
  const base = CAMELOT_HUES[(n - 1 + 12) % 12]
  return key.endsWith('B') ? { bg: base, fg: '#0E0F13' } : { bg: mixWithPanel(base, 0.4), fg: '#F2F4F8' }
}

const MINOR = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db']
const MAJOR = ['B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E']

export function musicalName(key: CamelotKey): string {
  const n = parseInt(key, 10)
  return key.endsWith('A') ? `${MINOR[n - 1]} minor` : `${MAJOR[n - 1]} major`
}
