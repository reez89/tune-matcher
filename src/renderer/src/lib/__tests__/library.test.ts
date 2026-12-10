import { describe, expect, it } from 'vitest'
import type { Track } from '@shared/types'
import { filterTracks, formatBpm, sortTracks } from '../library'

const t = (id: string, title: string, artist: string, bpm: number | null, key: Track['key']): Track => ({
  id, path: id, title, artist, bpm, key, durationSec: null, genre: null, year: null, album: null, sourceId: 's'
})
const lib = [
  t('a', 'Così', 'Élodie Rossi', 128, '8A'),
  t('b', 'Track 10', 'Zed', null, '10B'),
  t('c', 'Track 2', 'Abe', 120.5, null),
  t('d', 'Alpha', '', 100, '8B')
]

describe('filterTracks', () => {
  it('ignores case and accents, tokens AND', () => {
    expect(filterTracks(lib, 'COSI elodie', null).map((x) => x.id)).toEqual(['a'])
    expect(filterTracks(lib, 'track zed', null).map((x) => x.id)).toEqual(['b'])
  })
  it('filters by key', () => {
    expect(filterTracks(lib, '', '8B').map((x) => x.id)).toEqual(['d'])
  })
})

describe('sortTracks', () => {
  it('natural title sort', () => {
    expect(sortTracks(lib, 'title', 'asc').map((x) => x.id)).toEqual(['d', 'a', 'c', 'b'])
  })
  it('nulls last in both directions', () => {
    expect(sortTracks(lib, 'bpm', 'asc').map((x) => x.id)).toEqual(['d', 'c', 'a', 'b'])
    expect(sortTracks(lib, 'bpm', 'desc').map((x) => x.id)).toEqual(['a', 'c', 'd', 'b'])
    expect(sortTracks(lib, 'artist', 'asc').at(-1)!.id).toBe('d')
  })
  it('key by number then letter', () => {
    expect(sortTracks(lib, 'key', 'asc').map((x) => x.id)).toEqual(['a', 'd', 'b', 'c'])
    expect(sortTracks(lib, 'key', 'desc').map((x) => x.id)).toEqual(['b', 'd', 'a', 'c'])
  })
  it('does not mutate', () => {
    const copy = [...lib]
    sortTracks(lib, 'bpm', 'asc')
    expect(lib).toEqual(copy)
  })
})

describe('formatBpm', () => {
  it('formats', () => {
    expect(formatBpm(128)).toBe('128')
    expect(formatBpm(120.54)).toBe('120.5')
    expect(formatBpm(null)).toBe('—')
  })
})
