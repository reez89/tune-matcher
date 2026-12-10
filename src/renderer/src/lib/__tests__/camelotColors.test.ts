import { describe, expect, it } from 'vitest'
import { keyColor, musicalName } from '../camelotColors'

describe('musicalName', () => {
  it('maps keys', () => {
    expect(musicalName('8A')).toBe('A minor')
    expect(musicalName('8B')).toBe('C major')
    expect(musicalName('1A')).toBe('Ab minor')
    expect(musicalName('12B')).toBe('E major')
    expect(musicalName('12A')).toBe('Db minor')
  })
})

describe('keyColor', () => {
  it('B is full hue with dark text, A is darker with light text', () => {
    expect(keyColor('1B')).toEqual({ bg: '#E5484D', fg: '#0E0F13' })
    const a = keyColor('1A')
    expect(a.bg).not.toBe('#E5484D')
    expect(a.fg).toBe('#F2F4F8')
  })
  it('uses hue by number', () => {
    expect(keyColor('12B').bg).toBe('#E855C4')
  })
})
