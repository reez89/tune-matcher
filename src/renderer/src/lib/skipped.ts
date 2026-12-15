import type { Messages } from '@shared/i18n'
import { SKIP_DRM, SKIP_UNRECOGNIZED } from '@shared/types'

export interface SkippedGroup {
  reason: string
  label: string
  /** Spiegazione completa del motivo. */
  detail: string
  items: { path: string; reason: string }[]
}

/** Gli snapshot salvati prima delle traduzioni contengono le frasi italiane al posto dei codici. */
function normalize(reason: string): string {
  if (reason.startsWith('protetto da DRM')) return SKIP_DRM
  if (reason === 'formato audio non riconosciuto') return SKIP_UNRECOGNIZED
  return reason
}

function describe(reason: string, n: number, t: Messages): { label: string; detail: string } {
  if (reason === SKIP_DRM) return { label: t.skippedDrm(n), detail: t.skippedDrmDetail }
  const detail = reason === SKIP_UNRECOGNIZED ? t.skippedUnrecognized : reason
  return { label: `${n} · ${detail}`, detail }
}

/** Raggruppa i file non letti per motivo, dal gruppo più numeroso. */
export function groupSkipped(skipped: { path: string; reason: string }[], t: Messages): SkippedGroup[] {
  const map = new Map<string, SkippedGroup['items']>()
  for (const s of skipped) {
    const key = normalize(s.reason)
    map.set(key, [...(map.get(key) ?? []), s])
  }
  return [...map.entries()]
    .map(([reason, items]) => ({ reason, ...describe(reason, items.length, t), items }))
    .sort((a, b) => b.items.length - a.items.length)
}
