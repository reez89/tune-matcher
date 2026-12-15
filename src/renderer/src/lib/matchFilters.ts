import type { Messages } from '@shared/i18n'
import type { Match } from '@shared/types'

export type MatchFilters = {
  artists: string[]
  genres: string[]
  sources: string[]
  yearFrom: number | null
  yearTo: number | null
  onlyTopStars: boolean
}

export const emptyFilters: MatchFilters = { artists: [], genres: [], sources: [], yearFrom: null, yearTo: null, onlyTopStars: false }

export function activeFilterCount(f: MatchFilters): number {
  return f.artists.length + f.genres.length + f.sources.length + (f.yearFrom != null || f.yearTo != null ? 1 : 0) + (f.onlyTopStars ? 1 : 0)
}

const lc = (s: string): string => s.trim().toLowerCase()

export function applyMatchFilters(matches: Match[], f: MatchFilters): Match[] {
  if (activeFilterCount(f) === 0) return matches
  const artists = new Set(f.artists.map(lc))
  const genres = new Set(f.genres.map(lc))
  const sourceSet = new Set(f.sources)
  const yearFilter = f.yearFrom != null || f.yearTo != null
  return matches.filter(({ track: t, stars }) => {
    if (artists.size && !artists.has(lc(t.artist))) return false
    if (sourceSet.size && !sourceSet.has(t.sourceId)) return false
    if (genres.size && !(t.genre != null && genres.has(lc(t.genre)))) return false
    if (yearFilter) {
      if (t.year == null) return false
      if (f.yearFrom != null && t.year < f.yearFrom) return false
      if (f.yearTo != null && t.year > f.yearTo) return false
    }
    if (f.onlyTopStars && stars !== 3) return false
    return true
  })
}

export interface FacetOption { value: string; count: number }

function tally(values: (string | null)[]): FacetOption[] {
  // Raggruppa senza distinzione di maiuscole, mostrando la prima grafia incontrata.
  const map = new Map<string, FacetOption>()
  for (const v of values) {
    if (!v || !v.trim()) continue
    const k = lc(v)
    const cur = map.get(k)
    if (cur) cur.count++
    else map.set(k, { value: v.trim(), count: 1 })
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'it', { sensitivity: 'base' }))
}

export function facetOptions(matches: Match[]): {
  artists: FacetOption[]
  genres: FacetOption[]
  sources: FacetOption[]
  yearMin: number | null
  yearMax: number | null
} {
  const years = matches.map((m) => m.track.year).filter((y): y is number => y != null)
  return {
    artists: tally(matches.map((m) => m.track.artist)),
    genres: tally(matches.map((m) => m.track.genre)),
    sources: tally(matches.map((m) => m.track.sourceId)),
    yearMin: years.length ? Math.min(...years) : null,
    yearMax: years.length ? Math.max(...years) : null
  }
}

export function yearLabel(f: MatchFilters, t: Pick<Messages, 'sinceYear' | 'untilYear'>): string | null {
  if (f.yearFrom == null && f.yearTo == null) return null
  if (f.yearFrom != null && f.yearTo != null) return `${f.yearFrom}–${f.yearTo}`
  return f.yearFrom != null ? t.sinceYear(f.yearFrom) : t.untilYear(f.yearTo!)
}
