import { bpmFit } from './bpm'
import { keyRelation } from './camelot'
import type { Match, Track } from './types'

export function findMatches(
  selected: Track,
  library: Track[],
  opts: { tolerance: number; energyBoost: boolean }
): Match[] {
  if (selected.bpm == null || selected.key == null) return []
  const out: Match[] = []
  for (const track of library) {
    if (track.id === selected.id || track.bpm == null || track.key == null) continue
    const rel = keyRelation(selected.key, track.key, opts.energyBoost)
    if (!rel) continue
    const fit = bpmFit(selected.bpm, track.bpm, opts.tolerance)
    if (!fit) continue
    out.push({ track, stars: rel.stars, relation: rel.relation, factor: fit.factor, stretchPct: fit.stretchPct })
  }
  return out.sort((x, y) => y.stars - x.stars || Math.abs(x.stretchPct) - Math.abs(y.stretchPct))
}
