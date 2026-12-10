import { describe, it, expect } from 'vitest'
import { bpmFit } from '../bpm'

describe('bpmFit', () => {
  it('computes stretch for close bpm', () => {
    expect(bpmFit(124, 126)?.stretchPct).toBe(-1.6)
    expect(bpmFit(124, 126)?.factor).toBe(1)
  })
  it('detects double time', () => {
    expect(bpmFit(140, 70)?.factor).toBe(2)
    expect(bpmFit(140, 70)?.stretchPct).toBe(0)
  })
  it('detects half time', () => {
    expect(bpmFit(70, 140)?.factor).toBe(0.5)
  })
  it('returns null outside tolerance', () => {
    expect(bpmFit(124, 135)).toBeNull()
  })
  it('respects custom tolerance', () => {
    expect(bpmFit(124, 135, 0.1)).not.toBeNull()
    expect(bpmFit(124, 126, 0.01)).toBeNull()
  })
  it('rejects invalid bpm', () => {
    expect(bpmFit(124, 0)).toBeNull()
    expect(bpmFit(0, 124)).toBeNull()
  })
})
