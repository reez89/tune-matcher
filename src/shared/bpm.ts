const FACTORS = [1, 2, 0.5] as const

/** Miglior fattore (1, 2, 0.5) per portare `other` su `selected` entro la tolleranza. */
export function bpmFit(
  selected: number,
  other: number,
  tolerance = 0.06
): { factor: 0.5 | 1 | 2; stretchPct: number } | null {
  if (!(selected > 0) || !(other > 0)) return null
  let best: { factor: 0.5 | 1 | 2; stretch: number } | null = null
  for (const factor of FACTORS) {
    const stretch = selected / (other * factor) - 1
    if (Math.abs(stretch) > tolerance + 1e-9) continue
    if (!best || Math.abs(stretch) < Math.abs(best.stretch)) best = { factor, stretch }
  }
  if (!best) return null
  return { factor: best.factor, stretchPct: Math.round(best.stretch * 1000) / 10 + 0 }
}

/**
 * Come bpmFit, ma la % è lo stretch dell'acappella SELEZIONATA per arrivare al BPM di `other`:
 * (other*factor/selected - 1)*100. `factor` è applicato al BPM dell'altro brano.
 */
export function bpmFitStretchSelected(
  selected: number,
  other: number,
  tolerance = 0.06
): { factor: 0.5 | 1 | 2; stretchPct: number } | null {
  if (!(selected > 0) || !(other > 0)) return null
  let best: { factor: 0.5 | 1 | 2; stretch: number } | null = null
  for (const factor of FACTORS) {
    const stretch = (other * factor) / selected - 1
    if (Math.abs(stretch) > tolerance + 1e-9) continue
    if (!best || Math.abs(stretch) < Math.abs(best.stretch)) best = { factor, stretch }
  }
  if (!best) return null
  return { factor: best.factor, stretchPct: Math.round(best.stretch * 1000) / 10 + 0 }
}
