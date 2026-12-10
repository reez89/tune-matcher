export interface SkippedGroup {
  reason: string
  label: string
  items: { path: string; reason: string }[]
}

function labelFor(reason: string, n: number): string {
  if (reason.startsWith('protetto da DRM')) return `${n} protetti da DRM`
  return `${n} · ${reason}`
}

/** Raggruppa i file non letti per motivo, dal gruppo più numeroso. */
export function groupSkipped(skipped: { path: string; reason: string }[]): SkippedGroup[] {
  const map = new Map<string, SkippedGroup['items']>()
  for (const s of skipped) map.set(s.reason, [...(map.get(s.reason) ?? []), s])
  return [...map.entries()]
    .map(([reason, items]) => ({ reason, label: labelFor(reason, items.length), items }))
    .sort((a, b) => b.items.length - a.items.length)
}
