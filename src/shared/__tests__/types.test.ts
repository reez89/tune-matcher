import { describe, it, expect } from 'vitest'
import type { Track } from '@shared/types'

describe('scaffold', () => {
  it('builds a Track matching the shared type', () => {
    const t: Track = { id: '/a.mp3', path: '/a.mp3', title: 'A', artist: '', bpm: 124, key: '8A', durationSec: null, genre: null, year: null, album: null, sourceId: 's' }
    expect(t.key).toBe('8A')
  })
})
