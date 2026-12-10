import { describe, expect, it } from 'vitest'
import type { Match } from '@shared/types'
import { filterMatches } from '../matches'

const m = (title: string, artist: string): Match => ({
  track: { id: title, path: title, title, artist, bpm: 120, key: '8A', durationSec: null, genre: null, year: null, album: null, sourceId: 's' },
  stars: 3, relation: 'same', factor: 1, stretchPct: 0
})
const list = [m('One More Time', 'Daft Punk'), m('Così', 'Élodie'), m('Get Lucky', 'Daft Punk')]

describe('filterMatches', () => {
  it('empty query returns all', () => {
    expect(filterMatches(list, '')).toBe(list)
    expect(filterMatches(list, '   ')).toBe(list)
  })
  it('finds by artist, case-insensitive', () => {
    expect(filterMatches(list, 'DAFT punk')).toHaveLength(2)
  })
  it('ignores accents', () => {
    expect(filterMatches(list, 'cosi elodie').map((x) => x.track.id)).toEqual(['Così'])
  })
  it('tokens in AND', () => {
    expect(filterMatches(list, 'daft lucky').map((x) => x.track.id)).toEqual(['Get Lucky'])
    expect(filterMatches(list, 'daft zzz')).toEqual([])
  })
})
