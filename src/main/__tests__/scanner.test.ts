import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'fs'
import { randomBytes } from 'crypto'
import { tmpdir } from 'os'
import { join } from 'path'
import NodeID3 from 'node-id3'
import { scanFolder, defaultParser, keyFromNative } from '../scanner'
import type { ScanCache } from '../scanner'
import { assertRootDir, assertStringArray } from '../validate'

// Frame MPEG1 Layer III 128 kbps 44.1 kHz (417 byte), ripetuto.
function mp3Frames(n = 8): Buffer {
  const frame = Buffer.alloc(417)
  frame.set([0xff, 0xfb, 0x90, 0x00])
  return Buffer.concat(Array.from({ length: n }, () => frame))
}

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tm-scan-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function makeFixture(): void {
  const tagged = NodeID3.write(
    { title: 'Song', artist: 'Band', bpm: '124', initialKey: '8A', genre: 'House', year: '2019', album: 'Album X' },
    mp3Frames()
  ) as Buffer
  mkdirSync(join(dir, 'sub'))
  writeFileSync(join(dir, 'sub', 'good.mp3'), tagged)
  writeFileSync(join(dir, 'bad.mp3'), randomBytes(2048))
  writeFileSync(join(dir, 'notes.txt'), 'ciao')
  writeFileSync(join(dir, '.hidden.mp3'), tagged)
  writeFileSync(join(dir, '._good.mp3'), tagged)
}

describe('scanFolder', () => {
  it('reads tagged mp3, skips corrupt, ignores txt/hidden', async () => {
    makeFixture()
    const res = await scanFolder(dir)
    expect(res.root).toBe(dir)
    expect(res.tracks).toHaveLength(1)
    expect(res.tracks[0]).toMatchObject({
      id: join(dir, 'sub', 'good.mp3'),
      title: 'Song',
      artist: 'Band',
      bpm: 124,
      key: '8A',
      genre: 'House',
      year: 2019,
      album: 'Album X'
    })
    expect(res.skipped).toHaveLength(1)
    expect(res.skipped[0].path).toBe(join(dir, 'bad.mp3'))
  })

  it('falls back to filename and null key/bpm for untagged files', async () => {
    writeFileSync(join(dir, 'Plain Name.mp3'), mp3Frames())
    const res = await scanFolder(dir)
    expect(res.tracks[0]).toMatchObject({ title: 'Plain Name', artist: '', bpm: null, key: null, genre: null, year: null, album: null, sourceId: '' })
  })

  it('uses the cache: second scan does not call the parser', async () => {
    makeFixture()
    const cache = {}
    const parser = vi.fn(defaultParser)
    await scanFolder(dir, undefined, { cache, parser })
    expect(parser).toHaveBeenCalledTimes(2) // good + bad (bad non è in cache)
    parser.mockClear()
    const second = await scanFolder(dir, undefined, { cache, parser })
    expect(parser).toHaveBeenCalledTimes(1) // solo il corrotto
    expect(second.tracks).toHaveLength(1)
    expect(second.tracks[0].key).toBe('8A')
  })

  it('re-parses when the file changes', async () => {
    makeFixture()
    const cache = {}
    const parser = vi.fn(defaultParser)
    await scanFolder(dir, undefined, { cache, parser })
    parser.mockClear()
    const f = join(dir, 'sub', 'good.mp3')
    writeFileSync(f, NodeID3.write({ title: 'New', initialKey: '9A', bpm: '100' }, mp3Frames(9)) as Buffer)
    const res = await scanFolder(dir, undefined, { cache, parser })
    expect(res.tracks[0]).toMatchObject({ title: 'New', key: '9A', bpm: 100 })
  })

  it('limits concurrency and throttles progress', async () => {
    for (let i = 0; i < 30; i++) writeFileSync(join(dir, `t${i}.mp3`), mp3Frames(1))
    let active = 0
    let maxActive = 0
    const parser = async (): Promise<{ title: string }> => {
      active++
      maxActive = Math.max(maxActive, active)
      await new Promise((r) => setTimeout(r, 5))
      active--
      return { title: 'x' }
    }
    const calls: [number, number][] = []
    const res = await scanFolder(dir, (d, t) => calls.push([d, t]), { parser })
    expect(res.tracks).toHaveLength(30)
    expect(maxActive).toBeLessThanOrEqual(8)
    expect(calls.length).toBeLessThan(31) // throttled
    expect(calls[calls.length - 1]).toEqual([30, 30])
  })

  it('counts an unreadable folder in skipped and continues', async () => {
    makeFixture()
    const locked = join(dir, 'locked')
    mkdirSync(locked, { mode: 0o000 })
    try {
      const res = await scanFolder(dir)
      expect(res.tracks).toHaveLength(1)
      expect(res.skipped.some((s) => s.path === locked)).toBe(true)
    } finally {
      rmSync(locked, { recursive: true, force: true })
    }
  })
})

describe('year parsing', () => {
  it('falls back to date and rejects implausible years', async () => {
    const parser = async (p: string): Promise<Record<string, unknown>> =>
      p.includes('a.') ? { date: '2021-05-03' } : p.includes('b.') ? { year: 1066 } : { year: 2005, date: '1999' }
    for (const n of ['a.mp3', 'b.mp3', 'c.mp3']) writeFileSync(join(dir, n), mp3Frames(1))
    const res = await scanFolder(dir, undefined, { parser })
    expect(res.tracks.map((t) => t.year)).toEqual([2021, null, 2005])
  })
})

describe('validate', () => {
  it('assertRootDir accepts only existing absolute directories', async () => {
    await expect(assertRootDir(dir)).resolves.toBe(dir)
    await expect(assertRootDir(123)).rejects.toThrow()
    await expect(assertRootDir('relative/path')).rejects.toThrow()
    await expect(assertRootDir(join(dir, 'nope'))).rejects.toThrow()
    writeFileSync(join(dir, 'f.txt'), 'x')
    await expect(assertRootDir(join(dir, 'f.txt'))).rejects.toThrow()
    await expect(assertRootDir('/tmp\0/x')).rejects.toThrow()
  })
  it('assertStringArray', () => {
    expect(assertStringArray(['a'])).toEqual(['a'])
    expect(() => assertStringArray('a')).toThrow()
    expect(() => assertStringArray([1])).toThrow()
  })
})

describe('m4p / m4a', () => {
  it('puts DRM .m4p files in skipped with the DRM reason', async () => {
    writeFileSync(join(dir, 'bought.m4p'), 'x')
    const res = await scanFolder(dir)
    expect(res.tracks).toHaveLength(0)
    expect(res.skipped).toEqual([{ path: join(dir, 'bought.m4p'), reason: expect.stringContaining('protetto da DRM'), sourceId: '' }])
  })
  it('keyFromNative finds Serato initialkey case-insensitively', () => {
    expect(keyFromNative({ iTunes: [{ id: '----:com.apple.iTunes:INITIALKEY', value: ' 8A ' }] })).toBe('8A')
    expect(keyFromNative({ iTunes: [{ id: '----:com.apple.iTunes:initialkey', value: ['5B'] }] })).toBe('5B')
    expect(keyFromNative({ iTunes: [{ id: 'tmpo', value: 124 }] })).toBeUndefined()
    expect(keyFromNative(undefined)).toBeUndefined()
  })
})

describe('progressive cache persistence', () => {
  // persist riceve la cache viva: il test ne salva una copia, come farebbe un salvataggio su disco.
  const copy = (c: ScanCache): ScanCache => JSON.parse(JSON.stringify(c))

  it('an aborted scan still persists the entries read so far; the next scan does not re-parse them', async () => {
    for (let i = 0; i < 40; i++) writeFileSync(join(dir, `t${String(i).padStart(3, '0')}.mp3`), 'x')
    const controller = new AbortController()
    let n1 = 0
    let saved: ScanCache = {}
    const parser = async (): Promise<{ title: string }> => {
      if (++n1 === 20) controller.abort()
      return { title: 't' }
    }
    await expect(
      scanFolder(dir, undefined, {
        cache: {}, parser, signal: controller.signal, persist: async (c) => { saved = copy(c) }, persistEveryNew: 100000
      })
    ).rejects.toThrow()
    const onDisk = Object.keys(saved).length
    expect(onDisk).toBeGreaterThanOrEqual(20)
    expect(onDisk).toBeLessThan(40)

    let n2 = 0
    const res = await scanFolder(dir, undefined, { cache: saved, parser: async () => { n2++; return { title: 't' } } })
    expect(res.tracks).toHaveLength(40)
    expect(n2).toBe(40 - onDisk)
  })

  it('persists every N new files', async () => {
    for (let i = 0; i < 25; i++) writeFileSync(join(dir, `t${i}.mp3`), 'x')
    let saves = 0
    let saved: ScanCache = {}
    await scanFolder(dir, undefined, {
      cache: {},
      parser: async () => ({ title: 't' }),
      persist: async (c) => { saves++; saved = copy(c) },
      persistEveryNew: 10,
      persistEveryMs: 1e9
    })
    expect(saves).toBeGreaterThanOrEqual(2)
    expect(Object.keys(saved)).toHaveLength(25)
  })
})
