import type { CamelotKey } from '@shared/types'

export interface WheelSegment {
  key: CamelotKey
  path: string
  labelX: number
  labelY: number
}

const f = (n: number): string => n.toFixed(2)

function sector(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const p = (r: number, a: number): string => `${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 0 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`
}

/** 24 spicchi da 30°: il 12 in alto (-90°), numeri in senso orario; esterno = B, interno = A. */
export function wheelSegments(
  cx: number,
  cy: number,
  rOuterB: number,
  rInnerB: number,
  rOuterA: number,
  rInnerA: number
): WheelSegment[] {
  const gap = (1.2 * Math.PI) / 180
  const out: WheelSegment[] = []
  for (const letter of ['B', 'A'] as const) {
    const [r1, r0] = letter === 'B' ? [rOuterB, rInnerB] : [rOuterA, rInnerA]
    for (let n = 1; n <= 12; n++) {
      const mid = ((-90 + (n % 12) * 30) * Math.PI) / 180
      const half = (15 * Math.PI) / 180
      const rm = (r0 + r1) / 2
      out.push({
        key: `${n}${letter}` as CamelotKey,
        path: sector(cx, cy, r0, r1, mid - half + gap, mid + half - gap),
        labelX: cx + rm * Math.cos(mid),
        labelY: cy + rm * Math.sin(mid)
      })
    }
  }
  return out
}
