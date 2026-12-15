import { describe, expect, it } from 'vitest'
import type { Track } from '@shared/types'
import { addId, formatTotal, moveId, removeId, resolvePlaylist, restoreName, transitionCompatible } from '../playlist'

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
  it('drops the automatic name of older versions and keeps chosen names', () => {
    expect(restoreName('Mashup 05-12')).toBe('')
    expect(restoreName('Mashup 05-12 bis')).toBe('Mashup 05-12 bis')
    expect(restoreName('Sabato')).toBe('Sabato')
  })
  it('total', () => {
    expect(formatTotal(3725)).toBe('1:02:05')
  })
  it('transition compatibility', () => {
    expect(transitionCompatible(t(128, '8A'), t(130, '9A'))).toBe(true)
    expect(transitionCompatible(t(128, '8A'), t(130, '3B'))).toBe(false)
    expect(transitionCompatible(t(128, '8A'), t(null, '8A'))).toBe(false)
  })
  it('transition follows the chosen tolerance', () => {
    const a = t(100, '8A')
    const b = t(108, '8A') // stretch -7.4%
    expect(transitionCompatible(a, b, { tolerance: 0.06, energyBoost: false })).toBe(false)
    expect(transitionCompatible(a, b, { tolerance: 0.1, energyBoost: false })).toBe(true)
    expect(transitionCompatible(a, t(104, '8A'), { tolerance: 0.02, energyBoost: false })).toBe(false)
  })
  it('transition follows the energy boost setting', () => {
    expect(transitionCompatible(t(128, '8A'), t(128, '10A'), { tolerance: 0.06, energyBoost: false })).toBe(false)
    expect(transitionCompatible(t(128, '8A'), t(128, '10A'), { tolerance: 0.06, energyBoost: true })).toBe(true)
  })
  it('resolvePlaylist keeps the order and counts tracks that are not available', () => {
    const a = { ...t(128, '8A'), id: 'a' }
    const c = { ...t(128, '8A'), id: 'c' }
    expect(resolvePlaylist(['c', 'gone', 'a'], new Map([['a', a], ['c', c]]))).toEqual({ tracks: [c, a], missing: 1 })
  })
})
