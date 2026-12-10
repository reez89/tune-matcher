import { describe, it, expect } from 'vitest'
import { findMatches } from '../match'
import type { Track } from '../types'

const t = (id: string, bpm: number | null, key: Track['key']): Track => ({
  id, path: id, title: id, artist: '', bpm, key, durationSec: null, genre: null, year: null, album: null, sourceId: 's'
})
const opts = { tolerance: 0.06, energyBoost: false }

describe('findMatches', () => {
  const sel = t('sel', 124, '8A')

  it('excludes selected, null bpm, null key', () => {
    const lib = [sel, t('nobpm', null, '8A'), t('nokey', 124, null), t('ok', 124, '8B')]
    expect(findMatches(sel, lib, opts).map((m) => m.track.id)).toEqual(['ok'])
  })

  it('returns [] when selected has no bpm/key', () => {
    expect(findMatches(t('x', null, '8A'), [t('a', 124, '8A')], opts)).toEqual([])
    expect(findMatches(t('x', 124, null), [t('a', 124, '8A')], opts)).toEqual([])
  })

  it('sorts by stars desc then |stretch| asc', () => {
    const a = t('adj', 124, '9A') // 2 stars, 0
    const b = t('same-far', 128, '8A') // 3 stars, -3.1
    const c = t('rel-near', 125, '8B') // 3 stars, -0.8
    const res = findMatches(sel, [a, b, c], opts)
    expect(res.map((m) => m.track.id)).toEqual(['rel-near', 'same-far', 'adj'])
    expect(res[0]).toMatchObject({ stars: 3, relation: 'relative', factor: 1, stretchPct: -0.8 })
  })

  it('energy boost toggles 1-star matches', () => {
    const boost = t('boost', 124, '10A')
    expect(findMatches(sel, [boost], opts)).toEqual([])
    const res = findMatches(sel, [boost], { ...opts, energyBoost: true })
    expect(res[0]).toMatchObject({ stars: 1, relation: 'boost' })
  })

  it('filters by bpm tolerance, supports double time', () => {
    const far = t('far', 135, '8A')
    const dbl = t('dbl', 62, '8A')
    const res = findMatches(sel, [far, dbl], opts)
    expect(res.map((m) => m.track.id)).toEqual(['dbl'])
    expect(res[0].factor).toBe(2)
  })
})

describe('findMatches mode', () => {
  const o = { tolerance: 0.06, energyBoost: false }
  it("default is 'acappella'", () => {
    const sel = t('s', 124, '8A')
    const other = t('o', 126, '8A')
    expect(findMatches(sel, [other], o)).toEqual(findMatches(sel, [other], { ...o, mode: 'acappella' }))
  })
  it('stretch sign depends on mode (124 vs 126)', () => {
    const sel = t('s', 124, '8A')
    const other = t('o', 126, '8A')
    expect(findMatches(sel, [other], { ...o, mode: 'acappella' })[0].stretchPct).toBe(-1.6)
    expect(findMatches(sel, [other], { ...o, mode: 'instrumental' })[0].stretchPct).toBe(1.6)
  })
  it('instrumental supports double/half time with a consistent factor', () => {
    const r = findMatches(t('s', 140, '8A'), [t('o', 70, '8A')], { ...o, mode: 'instrumental' })
    expect(r[0]).toMatchObject({ factor: 2, stretchPct: 0 })
    const h = findMatches(t('s', 70, '8A'), [t('o', 140, '8A')], { ...o, mode: 'instrumental' })
    expect(h[0]).toMatchObject({ factor: 0.5, stretchPct: 0 })
  })
  it('instrumental respects tolerance', () => {
    expect(findMatches(t('s', 124, '8A'), [t('o', 135, '8A')], { ...o, mode: 'instrumental' })).toEqual([])
  })
  it('energy boost direction is inverted in instrumental mode', () => {
    const e = { tolerance: 0.06, energyBoost: true }
    const s8 = t('s', 124, '8A')
    const o10 = t('o', 124, '10A')
    expect(findMatches(s8, [o10], { ...e, mode: 'acappella' })).toHaveLength(1)
    expect(findMatches(s8, [o10], { ...e, mode: 'instrumental' })).toHaveLength(0)
    const s10 = t('s', 124, '10A')
    const o8 = t('o', 124, '8A')
    expect(findMatches(s10, [o8], { ...e, mode: 'acappella' })).toHaveLength(0)
    expect(findMatches(s10, [o8], { ...e, mode: 'instrumental' })).toHaveLength(1)
  })
  it('same/relative/adjacent are symmetric', () => {
    const s = t('s', 124, '8A')
    const lib = [t('a', 124, '8A'), t('b', 124, '8B'), t('c', 124, '9A'), t('d', 124, '7A')]
    const ids = (m: 'acappella' | 'instrumental'): string[] =>
      findMatches(s, lib, { ...o, mode: m }).map((x) => x.track.id).sort()
    expect(ids('instrumental')).toEqual(ids('acappella'))
  })
})
