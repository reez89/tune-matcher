import type { Track } from '@shared/types'
import { bpmFit } from '@shared/bpm'
import { keyRelation } from '@shared/camelot'

export interface PlaylistState {
  name: string
  ids: string[]
}

export const addId = (ids: string[], id: string): string[] => (ids.includes(id) ? ids : [...ids, id])
export const removeId = (ids: string[], id: string): string[] => ids.filter((x) => x !== id)

export function moveId(ids: string[], from: number, to: number): string[] {
  if (from === to || from < 0 || to < 0 || from >= ids.length || to >= ids.length) return ids
  const out = [...ids]
  const [x] = out.splice(from, 1)
  out.splice(to, 0, x)
  return out
}

export function defaultName(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `Mashup ${p(d.getDate())}-${p(d.getMonth() + 1)}`
}

export function formatTotal(sec: number): string {
  const s = Math.round(sec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export const totalDuration = (tracks: Track[]): number =>
  tracks.reduce((acc, t) => acc + (t.durationSec ?? 0), 0)

/** Brani della playlist presenti nella libreria, in ordine; `missing` = quelli di sorgenti disattivate o scollegate. */
export function resolvePlaylist(ids: string[], byId: Map<string, Track>): { tracks: Track[]; missing: number } {
  const tracks = ids.map((id) => byId.get(id)).filter((t): t is Track => !!t)
  return { tracks, missing: ids.length - tracks.length }
}

export interface TransitionOptions { tolerance: number; energyBoost: boolean }

/** Due brani consecutivi sono mixabili se chiave e BPM sono compatibili. */
export function transitionCompatible(
  a: Track,
  b: Track,
  { tolerance, energyBoost }: TransitionOptions = { tolerance: 0.06, energyBoost: false }
): boolean {
  if (!a.key || !b.key || a.bpm == null || b.bpm == null) return false
  return keyRelation(a.key, b.key, energyBoost) !== null && bpmFit(a.bpm, b.bpm, tolerance) !== null
}
