import { describe, it, expect } from 'vitest'
import { findMatches } from '../match'
import type { Track } from '../types'

const t = (id: string, bpm: number | null, key: Track['key']): Track => ({
  id, path: id, title: id, artist: '', bpm, key, durationSec: null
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
