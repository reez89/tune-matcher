import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { Source } from '@shared/types'
import { addSourceToList, migrateSources, labelFor, sourceIdFor } from '../sources'
import { loadSources, saveSources, loadSettings, saveSettings } from '../store'

const ok = (r: Source[] | { error: string }): Source[] => {
  if (!Array.isArray(r)) throw new Error(r.error)
  return r
}

describe('labels and ids', () => {
  it('builds labels', () => {
    expect(labelFor('/Users/me/Music/Music/Media.localized', 'appleMusic')).toBe('Libreria Musica')
    expect(labelFor('/Volumes/Extreme SSD/HUNTIN\' MEDIA', 'folder')).toBe("Extreme SSD · HUNTIN' MEDIA")
    expect(labelFor('/Volumes/Extreme SSD/a/b/Crates', 'folder')).toBe('Extreme SSD · Crates')
    expect(labelFor('/Volumes/USB', 'folder')).toBe('USB')
    expect(labelFor('/Users/me/DJ', 'folder')).toBe('DJ')
  })
  it('id is a stable 12-char sha1 prefix of the path', () => {
    expect(sourceIdFor('/a/b')).toMatch(/^[0-9a-f]{12}$/)
    expect(sourceIdFor('/a/b')).toBe(sourceIdFor('/a/b/'))
    expect(sourceIdFor('/a/b')).not.toBe(sourceIdFor('/a/c'))
  })
})

describe('addSourceToList', () => {
  const base = ok(addSourceToList([], '/Volumes/Disk/Music', 'folder'))
  it('adds enabled source with label and id', () => {
    expect(base).toEqual([
      { id: sourceIdFor('/Volumes/Disk/Music'), path: '/Volumes/Disk/Music', label: 'Disk · Music', enabled: true, kind: 'folder' }
    ])
  })
  it('rejects duplicates', () => {
    expect(addSourceToList(base, '/Volumes/Disk/Music/', 'folder')).toHaveProperty('error')
  })
  it('rejects a folder nested inside an existing source', () => {
    const r = addSourceToList(base, '/Volumes/Disk/Music/House', 'folder')
    expect(r).toHaveProperty('error')
  })
  it('rejects a folder that contains an existing source', () => {
    expect(addSourceToList(base, '/Volumes/Disk', 'folder')).toHaveProperty('error')
  })
  it('does not confuse sibling folders sharing a prefix', () => {
    expect(ok(addSourceToList(base, '/Volumes/Disk/Music2', 'folder'))).toHaveLength(2)
  })
})

describe('migrateSources', () => {
  it('creates sources from lastFolder + Apple Music, both enabled', () => {
    const s = migrateSources({ lastFolder: '/Volumes/Disk/Mix' }, '/Users/me/Music/Music/Media')
    expect(s.map((x) => [x.path, x.kind, x.enabled, x.label])).toEqual([
      ['/Volumes/Disk/Mix', 'folder', true, 'Disk · Mix'],
      ['/Users/me/Music/Music/Media', 'appleMusic', true, 'Libreria Musica']
    ])
  })
  it('does not duplicate when lastFolder is the Apple Music folder', () => {
    const s = migrateSources({ lastFolder: '/Users/me/Music/Music/Media' }, '/Users/me/Music/Music/Media')
    expect(s).toHaveLength(1)
    expect(s[0].kind).toBe('appleMusic')
  })
  it('skips nested sources and handles empty input', () => {
    expect(migrateSources({ lastFolder: '/Users/me/Music/Music/Media/sub' }, '/Users/me/Music/Music/Media')).toHaveLength(1)
    expect(migrateSources({}, null)).toEqual([])
  })
  it('keeps existing sources untouched', () => {
    const existing: Source[] = [{ id: 'x', path: '/p', label: 'p', enabled: false, kind: 'folder' }]
    expect(migrateSources({ sources: existing, lastFolder: '/other' }, '/apple')).toBe(existing)
  })
})

describe('loadSources (persistence)', () => {
  let ud: string
  beforeEach(() => { ud = mkdtempSync(join(tmpdir(), 'tm-src-')) })
  afterEach(() => rmSync(ud, { recursive: true, force: true }))
  it('migrates once from lastFolder and persists', async () => {
    await saveSettings(ud, { lastFolder: '/Volumes/Disk/Mix' })
    const first = await loadSources(ud, null)
    expect(first).toHaveLength(1)
    expect((await loadSettings(ud)).sources).toEqual(first)
    await saveSources(ud, [{ ...first[0], enabled: false }])
    expect((await loadSources(ud, '/apple'))[0].enabled).toBe(false) // nessuna nuova migrazione
  })
})

import { mergeLibrary } from '../sources'
import { loadCache, saveCache, CACHE_VERSION } from '../store'
import { scanFolder } from '../scanner'
import { writeFileSync, mkdirSync } from 'fs'
import type { ScanResult, Track } from '@shared/types'

const tr = (id: string, sourceId: string): Track => ({
  id, path: id, title: id, artist: '', bpm: 120, key: '8A', durationSec: null, genre: null, year: null, album: null, sourceId
})
const src = (id: string, enabled = true): Source => ({ id, path: `/p/${id}`, label: id, enabled, kind: 'folder' })
const res = (id: string, n: number): ScanResult => ({
  root: `/p/${id}`,
  tracks: Array.from({ length: n }, (_, i) => tr(`/p/${id}/${i}.mp3`, id)),
  skipped: [{ path: `/p/${id}/bad.mp3`, reason: 'x', sourceId: id }]
})

describe('mergeLibrary', () => {
  it('excludes disabled and unavailable sources from tracks but reports their status', () => {
    const lib = mergeLibrary([
      { source: src('a'), available: true, result: res('a', 2) },
      { source: src('b', false), available: true, result: res('b', 3) },
      { source: src('c'), available: false, result: null }
    ])
    expect(lib.tracks.map((t) => t.sourceId)).toEqual(['a', 'a'])
    expect(lib.skipped.map((s) => s.sourceId)).toEqual(['a'])
    expect(lib.sources).toEqual([
      { id: 'a', available: true, trackCount: 2, skippedCount: 1 },
      { id: 'b', available: true, trackCount: 3, skippedCount: 1 },
      { id: 'c', available: false, trackCount: 0, skippedCount: 0 }
    ])
  })
})

describe('existing v2 cache is reused', () => {
  it('keeps CACHE_VERSION=2 and does not re-parse cached files, re-tagging sourceId', async () => {
    expect(CACHE_VERSION).toBe(2)
    const root = mkdtempSync(join(tmpdir(), 'tm-v2-'))
    const ud = mkdtempSync(join(tmpdir(), 'tm-v2ud-'))
    try {
      const f = join(root, 'a.mp3')
      writeFileSync(f, 'x')
      const st = require('fs').statSync(f)
      const old = { ...tr(f, ''), sourceId: undefined } // voce scritta prima di sourceId
      writeFileSync(join(ud, 'cache.json'), JSON.stringify({ version: 2, entries: { [f]: { mtimeMs: st.mtimeMs, size: st.size, track: old } } }))
      const cache = await loadCache(ud)
      expect(Object.keys(cache)).toEqual([f])
      let parsed = 0
      const r = await scanFolder(root, undefined, { cache, sourceId: 'S1', parser: async () => { parsed++; return {} } })
      expect(parsed).toBe(0)
      expect(r.tracks[0].sourceId).toBe('S1')
      void saveCache; void mkdirSync
    } finally {
      rmSync(root, { recursive: true, force: true })
      rmSync(ud, { recursive: true, force: true })
    }
  })
})
