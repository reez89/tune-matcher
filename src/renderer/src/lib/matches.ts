import type { Match } from '@shared/types'
import { searchTokens, trackMatchesTokens } from './library'

/** Filtra i match per titolo/artista (stessa normalizzazione della libreria). */
export function filterMatches(matches: Match[], query: string): Match[] {
  const tokens = searchTokens(query)
  if (tokens.length === 0) return matches
  return matches.filter((m) => trackMatchesTokens(m.track, tokens))
}
