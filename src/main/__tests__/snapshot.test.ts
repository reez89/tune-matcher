import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { scanFolder } from '../scanner'
import { loadCache, saveCache, saveSourceSnapshot, loadSourceSnapshot, getSharedCache, resetSharedCache, SNAPSHOT_VERSION } from '../store'
import { filterToRoot } from '../validate'
import type { ScanResult, Track } from '@shared/types'

let dir: string
let music: string
let userData: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tm-snap-'))
  music = join(dir, 'music')
  userData = join(dir, 'ud')
  mkdirSync(music)
  mkdirSync(userData)
  resetSharedCache()
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const track = (path: string): Track => ({
  id: path, path, title: 't', artist: '', bpm: null, key: null, durationSec: null, genre: null, year: null, album: null, sourceId: 's'
})

describe('incremental cache', () => {
  it('an aborted scan leaves read entries on disk; the next scan does not re-parse them', async () => {
    for (let i = 0; i < 40; i++) writeFileSync(join(music, `t${String(i).padStart(3, '0')}.mp3`), 'x')
    const controller = new AbortController()
    let n1 = 0
    const parser = async (): Promise<{ title: string }> => {
      if (++n1 === 20) controller.abort()
      return { title: 't' }
    }
    const cache = await getSharedCache(userData)
    await expect(
      scanFolder(music, undefined, {
        cache, parser, signal: controller.signal, persist: (c) => saveCache(userData, c), persistEveryNew: 100000
      })
    ).rejects.toThrow()
    const onDisk = Object.keys(await loadCache(userData)).length
    expect(onDisk).toBeGreaterThanOrEqual(20)
    expect(onDisk).toBeLessThan(40)

    resetSharedCache() // come dopo un riavvio: rilegge da disco
    let n2 = 0
    const res = await scanFolder(music, undefined, {
      cache: await getSharedCache(userData),
      parser: async () => { n2++; return { title: 't' } }
    })
    expect(res.tracks).toHaveLength(40)
    expect(n2).toBe(40 - onDisk)
  })

  it('saves progressively (every N new files) without leaving .tmp files', async () => {
    for (let i = 0; i < 25; i++) writeFileSync(join(music, `t${i}.mp3`), 'x')
    let saves = 0
    await scanFolder(music, undefined, {
      cache: {},
      parser: async () => ({ title: 't' }),
      persist: async (c) => { saves++; await saveCache(userData, c) },
      persistEveryNew: 10,
      persistEveryMs: 1e9
    })
    expect(saves).toBeGreaterThanOrEqual(2)
    expect(Object.keys(await loadCache(userData))).toHaveLength(25)
    expect(readdirSync(userData).filter((f) => f.endsWith('.tmp'))).toEqual([])
  })

  it('shared cache is loaded once and reused', async () => {
    expect(await getSharedCache(userData)).toBe(await getSharedCache(userData))
  })
})

describe('per-source snapshot', () => {
  const mk = (): ScanResult => ({
    root: music,
    tracks: [track(join(music, 'a.mp3'))],
    skipped: [{ path: join(music, 'bad.mp3'), reason: 'x', sourceId: 'src1' }]
  })
  const expected = (): ScanResult => ({
    root: music,
    tracks: [{ ...track(join(music, 'a.mp3')), sourceId: 'src1' }],
    skipped: [{ path: join(music, 'bad.mp3'), reason: 'x', sourceId: 'src1' }]
  })
  it('round-trips and tags tracks with the source id', async () => {
    await saveSourceSnapshot(userData, 'src1', mk())
    expect(await loadSourceSnapshot(userData, 'src1')).toEqual(expected())
    expect(existsSync(join(userData, 'snapshots', 'src1.json'))).toBe(true)
  })
  it('snapshots of different sources are independent', async () => {
    await saveSourceSnapshot(userData, 'src1', mk())
    await saveSourceSnapshot(userData, 'src2', { root: join(dir, 'b'), tracks: [], skipped: [] })
    expect((await loadSourceSnapshot(userData, 'src1'))?.tracks).toHaveLength(1)
    expect((await loadSourceSnapshot(userData, 'src2'))?.tracks).toHaveLength(0)
  })
  it('returns null for missing, corrupt or other-version files', async () => {
    expect(await loadSourceSnapshot(userData, 'src1')).toBeNull()
    await saveSourceSnapshot(userData, 'src1', mk())
    const f = join(userData, 'snapshots', 'src1.json')
    writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), version: SNAPSHOT_VERSION + 1 }))
    expect(await loadSourceSnapshot(userData, 'src1')).toBeNull()
    writeFileSync(f, '{broken')
    expect(await loadSourceSnapshot(userData, 'src1')).toBeNull()
  })
})

describe('filterToRoot', () => {
  it('keeps only paths inside root (no prefix tricks or traversal)', () => {
    const root = '/Users/me/Music'
    const f = filterToRoot(
      {
        root,
        tracks: [
          track('/Users/me/Music/a.mp3'), track('/Users/me/Music/sub/b.mp3'), track('/Users/me/Music2/c.mp3'),
          track('/Users/me/Music/../Secret/d.mp3'), track('/etc/passwd')
        ],
        skipped: [{ path: '/Users/me/Music/x.mp3', reason: '', sourceId: 's' }, { path: '/Users/me/Musicx/y.mp3', reason: '', sourceId: 's' }]
      },
      root
    )
    expect(f.tracks.map((t) => t.path)).toEqual(['/Users/me/Music/a.mp3', '/Users/me/Music/sub/b.mp3'])
    expect(f.skipped.map((s) => s.path)).toEqual(['/Users/me/Music/x.mp3'])
  })
})
