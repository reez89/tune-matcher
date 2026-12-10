import { describe, expect, it } from 'vitest'
import { formatTime, seekFromPointer, skipPosition } from '../player'

describe('player utils', () => {
  it('formatTime', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(65.9)).toBe('1:05')
    expect(formatTime(NaN)).toBe('0:00')
    expect(formatTime(null)).toBe('0:00')
    expect(formatTime(3600)).toBe('60:00')
  })
  it('seekFromPointer', () => {
    expect(seekFromPointer(150, 100, 200, 240)).toBe(60)
    expect(seekFromPointer(50, 100, 200, 240)).toBe(0)
    expect(seekFromPointer(999, 100, 200, 240)).toBe(240)
    expect(seekFromPointer(150, 100, 0, 240)).toBe(0)
    expect(seekFromPointer(150, 100, 200, NaN)).toBe(0)
  })
  it('skipPosition', () => {
    expect(skipPosition(5, -10, 100)).toBe(0)
    expect(skipPosition(95, 10, 100)).toBe(100)
    expect(skipPosition(30, 10, 100)).toBe(40)
  })
})
