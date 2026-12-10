import { describe, expect, it } from 'vitest'
import type { Track } from '@shared/types'
import { addId, defaultName, formatTotal, moveId, removeId, transitionCompatible } from '../playlist'

const t = (bpm: number | null, key: Track['key']): Track => ({ id: 'x', path: 'x', title: '', artist: '', bpm, key, durationSec: null, genre: null, year: null, album: null, sourceId: 's' })

describe('playlist', () => {
  it('add without duplicates', () => {
    expect(addId(['a'], 'b')).toEqual(['a', 'b'])
    expect(addId(['a'], 'a')).toEqual(['a'])
  })
  it('remove', () => expect(removeId(['a', 'b'], 'a')).toEqual(['b']))
  it('move', () => {
    expect(moveId(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveId(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveId(['a'], 0, 5)).toEqual(['a'])
  })
  it('name and total', () => {
    expect(defaultName(new Date(2026, 11, 5))).toBe('Mashup 05-12')
    expect(formatTotal(3725)).toBe('1:02:05')
  })
  it('transition compatibility', () => {
    expect(transitionCompatible(t(128, '8A'), t(130, '9A'))).toBe(true)
    expect(transitionCompatible(t(128, '8A'), t(130, '3B'))).toBe(false)
    expect(transitionCompatible(t(128, '8A'), t(null, '8A'))).toBe(false)
  })
})
