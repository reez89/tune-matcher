import type { CamelotKey, Track } from '@shared/types'

export type SortBy = 'title' | 'artist' | 'bpm' | 'key'
export type SortDir = 'asc' | 'desc'

const norm = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Token della ricerca (normalizzati, senza accenti). */
export const searchTokens = (query: string): string[] => norm(query).split(/\s+/).filter(Boolean)

/** Vero se titolo+artista contengono tutti i token (AND). */
export const trackMatchesTokens = (t: Track, tokens: string[]): boolean => {
  if (tokens.length === 0) return true
  const hay = norm(`${t.title} ${t.artist}`)
  return tokens.every((tok) => hay.includes(tok))
}

export function filterTracks(tracks: Track[], search: string, keyFilter: CamelotKey | null): Track[] {
  const tokens = searchTokens(search)
  if (tokens.length === 0 && !keyFilter) return tracks
  return tracks.filter((t) => {
    if (keyFilter && t.key !== keyFilter) return false
    return trackMatchesTokens(t, tokens)
  })
}

function keyRank(k: CamelotKey): number {
  return parseInt(k, 10) * 2 + (k.endsWith('B') ? 1 : 0)
}

export function sortTracks(tracks: Track[], sortBy: SortBy, dir: SortDir): Track[] {
  const sign = dir === 'asc' ? 1 : -1
  const value = (t: Track): string | number | null =>
    sortBy === 'key' ? (t.key ? keyRank(t.key) : null) : sortBy === 'bpm' ? t.bpm : t[sortBy] || null
  return [...tracks].sort((a, b) => {
    const x = value(a)
    const y = value(b)
    if (x == null && y == null) return 0
    if (x == null) return 1
    if (y == null) return -1
    const c =
      typeof x === 'string' && typeof y === 'string'
        ? x.localeCompare(y, 'it', { numeric: true, sensitivity: 'base' })
        : (x as number) - (y as number)
    return c * sign
  })
}

export function formatBpm(bpm: number | null): string {
  if (bpm == null) return '—'
  const r = Math.round(bpm * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}
