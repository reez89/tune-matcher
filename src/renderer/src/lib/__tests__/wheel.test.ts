import { describe, expect, it } from 'vitest'
import { wheelSegments } from '../wheel'

const segs = wheelSegments(150, 150, 145, 100, 96, 58)
const get = (k: string) => segs.find((s) => s.key === k)!

describe('wheelSegments', () => {
  it('has 24 unique keys', () => {
    expect(segs).toHaveLength(24)
    expect(new Set(segs.map((s) => s.key)).size).toBe(24)
  })
  it('12 at top, numbers clockwise', () => {
    expect(get('12B').labelX).toBeCloseTo(150)
    expect(get('12B').labelY).toBeLessThan(150)
    expect(get('3B').labelX).toBeGreaterThan(150)
    expect(get('6B').labelY).toBeGreaterThan(150)
    expect(get('9B').labelX).toBeLessThan(150)
  })
  it('B outer ring, A inner ring', () => {
    const d = (k: string) => Math.hypot(get(k).labelX - 150, get(k).labelY - 150)
    expect(d('8B')).toBeGreaterThan(d('8A'))
  })
})
