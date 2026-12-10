import { describe, it, expect } from 'vitest'
import { normalizeKey, keyRelation } from '../camelot'

describe('normalizeKey', () => {
  it.each([
    ['08A', '8A'], ['8a', '8A'], ['Am', '8A'], ['A minor', '8A'], ['C', '8B'],
    ['F#m', '11A'], ['Gbm', '11A'], ['Db', '3B'], ['xyz', null], ['', null],
    ['13A', null], ['0A', null], ['12b', '12B'], [' 5a ', '5A'],
    ['A♭', '4B'], ['F♯m', '11A'], ['Abm', '1A'], ['G#m', '1A'], ['B', '1B'], ['Cb', '1B'],
    ['Bb', '6B'], ['Bbm', '3A'], ['bm', '10A'], ['Bmin', '10A'], ['C major', '8B'],
    ['Cmaj', '8B'], ['E', '12B'], ['C#m', '12A'], ['Dm', '7A'], ['H', null], ['Am7', null]
  ])('%j -> %j', (raw, expected) => {
    expect(normalizeKey(raw)).toBe(expected)
  })
  it('handles null/undefined', () => {
    expect(normalizeKey(null)).toBeNull()
    expect(normalizeKey(undefined)).toBeNull()
  })
})

describe('keyRelation', () => {
  it('same key = 3 stars', () => {
    expect(keyRelation('8A', '8A', false)).toEqual({ stars: 3, relation: 'same' })
  })
  it('relative = 3 stars', () => {
    expect(keyRelation('8A', '8B', false)?.relation).toBe('relative')
    expect(keyRelation('8A', '8B', false)?.stars).toBe(3)
  })
  it('adjacent, circular 12<->1', () => {
    expect(keyRelation('12A', '1A', false)?.stars).toBe(2)
    expect(keyRelation('1A', '12A', false)?.relation).toBe('adjacent')
    expect(keyRelation('8A', '9A', false)?.stars).toBe(2)
    expect(keyRelation('8A', '7A', false)?.stars).toBe(2)
  })
  it('different letter and number is null', () => {
    expect(keyRelation('8A', '9B', false)).toBeNull()
  })
  it('energy boost +2/+7 same letter, circular', () => {
    expect(keyRelation('8A', '10A', false)).toBeNull()
    expect(keyRelation('8A', '10A', true)).toEqual({ stars: 1, relation: 'boost' })
    expect(keyRelation('8A', '3A', true)?.stars).toBe(1)
    expect(keyRelation('11B', '1B', true)?.stars).toBe(1)
    expect(keyRelation('8A', '10B', true)).toBeNull()
    expect(keyRelation('8A', '6A', true)).toBeNull()
  })
})
