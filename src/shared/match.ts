import { bpmFit, bpmFitStretchSelected } from './bpm'
import { keyRelation } from './camelot'
import type { FindMatchesOptions, Match, Track } from './types'

export function findMatches(
  selected: Track,
  library: Track[],
  opts: FindMatchesOptions
): Match[] {
  if (selected.bpm == null || selected.key == null) return []
  const instrumental = opts.mode === 'instrumental'
  const out: Match[] = []
  for (const track of library) {
    if (track.id === selected.id || track.bpm == null || track.key == null) continue
    // Energy boost: in 'acappella' l'altro è +2/+7 sul selezionato; in 'instrumental' il selezionato è +2/+7 sull'altro.
    const rel = instrumental
      ? keyRelation(track.key, selected.key, opts.energyBoost)
      : keyRelation(selected.key, track.key, opts.energyBoost)
    if (!rel) continue
    const fit = instrumental
      ? bpmFitStretchSelected(selected.bpm, track.bpm, opts.tolerance)
      : bpmFit(selected.bpm, track.bpm, opts.tolerance)
    if (!fit) continue
    out.push({ track, stars: rel.stars, relation: rel.relation, factor: fit.factor, stretchPct: fit.stretchPct })
  }
  return out.sort((x, y) => y.stars - x.stars || Math.abs(x.stretchPct) - Math.abs(y.stretchPct))
}
