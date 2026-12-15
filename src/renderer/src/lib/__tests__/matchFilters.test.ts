import { describe, expect, it } from 'vitest'
import { MESSAGES } from '@shared/i18n'
import type { Match } from '@shared/types'
import { activeFilterCount, applyMatchFilters, emptyFilters, facetOptions, yearLabel } from '../matchFilters'

const m = (id: string, artist: string, genre: string | null, year: number | null, stars: 1 | 2 | 3 = 3): Match => ({
  track: { id, path: id, title: id, artist, bpm: 120, key: '8A', durationSec: null, genre, year, album: null, sourceId: id < 'c' ? 's1' : 's2' },
  stars, relation: 'same', factor: 1, stretchPct: 0
})
const list = [
  m('a', 'Daft Punk', 'House', 2001),
  m('b', 'daft punk', 'Disco', 2013, 2),
  m('c', 'Moby', 'house', 2018),
  m('d', 'Moby', null, null, 1)
]
const ids = (r: Match[]) => r.map((x) => x.track.id)

describe('matchFilters', () => {
  it('empty filters return the same list', () => {
    expect(applyMatchFilters(list, emptyFilters)).toBe(list)
    expect(activeFilterCount(emptyFilters)).toBe(0)
  })
  it('artists: exact, case-insensitive, OR inside', () => {
    expect(ids(applyMatchFilters(list, { ...emptyFilters, artists: ['DAFT PUNK'] }))).toEqual(['a', 'b'])
    expect(ids(applyMatchFilters(list, { ...emptyFilters, artists: ['Daft Punk', 'Moby'] }))).toEqual(['a', 'b', 'c', 'd'])
    expect(applyMatchFilters(list, { ...emptyFilters, artists: ['Daft'] })).toEqual([])
  })
  it('genres exclude null genre', () => {
    expect(ids(applyMatchFilters(list, { ...emptyFilters, genres: ['House'] }))).toEqual(['a', 'c'])
  })
  it('AND between different filters', () => {
    expect(ids(applyMatchFilters(list, { ...emptyFilters, artists: ['Moby'], genres: ['house'] }))).toEqual(['c'])
  })
  it('year range excludes null years', () => {
    expect(ids(applyMatchFilters(list, { ...emptyFilters, yearFrom: 2010 }))).toEqual(['b', 'c'])
    expect(ids(applyMatchFilters(list, { ...emptyFilters, yearTo: 2013 }))).toEqual(['a', 'b'])
    expect(ids(applyMatchFilters(list, { ...emptyFilters, yearFrom: 2002, yearTo: 2015 }))).toEqual(['b'])
  })
  it('filters by source id', () => {
    expect(ids(applyMatchFilters(list, { ...emptyFilters, sources: ['s2'] }))).toEqual(['c', 'd'])
    expect(activeFilterCount({ ...emptyFilters, sources: ['s1', 's2'] })).toBe(2)
    expect(facetOptions(list).sources).toEqual([{ value: 's1', count: 2 }, { value: 's2', count: 2 }])
  })
  it('only top stars', () => {
    expect(ids(applyMatchFilters(list, { ...emptyFilters, onlyTopStars: true }))).toEqual(['a', 'c'])
  })
  it('activeFilterCount counts year range once', () => {
    expect(activeFilterCount({ artists: ['x', 'y'], genres: ['g'], sources: [], yearFrom: 1, yearTo: 2, onlyTopStars: true })).toBe(5)
  })
  it('facetOptions sorted by count then name', () => {
    const f = facetOptions(list)
    expect(f.artists).toEqual([{ value: 'Daft Punk', count: 2 }, { value: 'Moby', count: 2 }])
    expect(f.genres).toEqual([{ value: 'House', count: 2 }, { value: 'Disco', count: 1 }])
    expect(f.yearMin).toBe(2001)
    expect(f.yearMax).toBe(2018)
    expect(facetOptions([]).yearMin).toBeNull()
  })
  it('yearLabel', () => {
    expect(yearLabel({ ...emptyFilters, yearFrom: 2015, yearTo: 2020 }, MESSAGES.en)).toBe('2015–2020')
    expect(yearLabel({ ...emptyFilters, yearFrom: 2015 }, MESSAGES.en)).toBe('from 2015')
    expect(yearLabel({ ...emptyFilters, yearTo: 2020 }, MESSAGES.de)).toBe('bis 2020')
    expect(yearLabel(emptyFilters, MESSAGES.en)).toBeNull()
  })
})
