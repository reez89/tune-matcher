import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, existsSync, statSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { createLibrary, FORMAT_VERSION, type LibraryDeps } from '../library'
import type { RawTags } from '../scanner'
import type { AddSourceError, LibraryState } from '@shared/types'

let dir: string
let ud: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tm-lib-'))
  ud = join(dir, 'userData')
  mkdirSync(ud)
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** Crea una cartella di musica con file finti (il parser dei test non legge il contenuto). */
function folder(name: string, files: string[]): string {
  const p = join(dir, name)
  mkdirSync(p, { recursive: true })
  for (const f of files) writeFileSync(join(p, f), 'x')
  return p
}

/** Parser finto che conta le letture per percorso. */
function countingParser(): { parser: (p: string) => Promise<RawTags>; calls: string[] } {
  const calls: string[] = []
  return { calls, parser: async (p) => { calls.push(p); return { title: p.split(/[\\/]/).pop() } } }
}

function lib(extra: Partial<LibraryDeps> = {}) {
  return createLibrary({ userDataDir: ud, detectAppleMusic: async () => null, ...extra })
}

const paths = (s: LibraryState): string[] => s.library.tracks.map((t) => t.path).sort()
const added = (r: LibraryState | { error: AddSourceError }): LibraryState => {
  if ('error' in r) throw new Error(r.error.code)
  return r
}

describe('Libreria: sorgenti', () => {
  it('starts with no sources and an empty library', async () => {
    const s = await lib().state()
    expect(s.sources).toEqual([])
    expect(s.library.tracks).toEqual([])
  })

  it('migrates the legacy lastFolder setting into a source', async () => {
    const music = folder('music', [])
    writeFileSync(join(ud, 'settings.json'), JSON.stringify({ lastFolder: music }))
    const s = await lib().state()
    expect(s.sources.map((x) => [x.path, x.enabled, x.available])).toEqual([[music, true, true]])
  })

  it('on first start adds the detected Apple Music folder as an appleMusic source', async () => {
    const apple = folder('apple', [])
    const s = await lib({ detectAppleMusic: async () => apple }).state()
    expect(s.sources.map((x) => [x.path, x.kind])).toEqual([[apple, 'appleMusic']])
  })

  it('a re-added Apple Music folder gets the appleMusic kind again', async () => {
    const apple = folder('apple', [])
    const l = lib({ detectAppleMusic: async () => apple })
    const id = (await l.state()).sources[0].id
    await l.removeSource(id)
    const s = added(await l.addSource(apple))
    expect(s.sources[0].kind).toBe('appleMusic')
  })

  it('refuses duplicate and nested sources', async () => {
    const music = folder('music', [])
    folder('music/sub', [])
    const l = lib()
    added(await l.addSource(music))
    expect(await l.addSource(music)).toHaveProperty('error')
    expect(await l.addSource(join(music, 'sub'))).toHaveProperty('error')
  })

  it('persists sources across instances', async () => {
    const music = folder('music', [])
    added(await lib().addSource(music))
    expect((await lib().state()).sources.map((s) => s.path)).toEqual([music])
  })
})

describe('Libreria: scansione e snapshot', () => {
  it('scans active sources and shows the library instantly on the next start, without re-reading', async () => {
    const music = folder('music', ['a.mp3', 'b.mp3'])
    const p1 = countingParser()
    const l1 = lib({ parser: p1.parser })
    added(await l1.addSource(music))
    const s = await l1.scan()
    expect(paths(s)).toEqual([join(music, 'a.mp3'), join(music, 'b.mp3')])
    expect(p1.calls).toHaveLength(2)

    const p2 = countingParser()
    const l2 = lib({ parser: p2.parser })
    expect(paths(await l2.state())).toEqual(paths(s)) // dallo snapshot
    await l2.scan()
    expect(p2.calls).toEqual([]) // dalla cache dei tag
  })

  it('reports progress with the source label', async () => {
    const music = folder('music', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    added(await l.addSource(music))
    const seen: { label: string; done: number; total: number }[] = []
    await l.scan((p) => seen.push(p))
    expect(seen.at(-1)).toMatchObject({ label: 'music', done: 1, total: 1 })
  })

  it('ignores snapshot entries outside the source folder', async () => {
    const music = folder('music', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    const s = added(await l.addSource(music))
    await l.scan()
    const id = s.sources[0].id
    const f = join(ud, 'snapshots', `${id}.json`)
    const snap = JSON.parse(readFileSync(f, 'utf8'))
    snap.tracks.push({ ...snap.tracks[0], id: join(dir, 'secret.mp3'), path: join(dir, 'secret.mp3') })
    writeFileSync(f, JSON.stringify(snap))
    expect(paths(await lib().state())).toEqual([join(music, 'a.mp3')])
  })

  it('ignores a cache or snapshot written with another format version', async () => {
    const music = folder('music', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    added(await l.addSource(music))
    await l.scan()
    for (const f of [join(ud, 'cache.json'), ...readdirSync(join(ud, 'snapshots')).map((n) => join(ud, 'snapshots', n))]) {
      writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), version: FORMAT_VERSION - 1 }))
    }
    const p = countingParser()
    const l2 = lib({ parser: p.parser })
    expect((await l2.state()).library.tracks).toEqual([])
    await l2.scan()
    expect(p.calls).toHaveLength(1)
  })
})

describe('Libreria: compatibilità con i dati già salvati', () => {
  it('migrates only once: a later start with Apple Music detected keeps the saved sources', async () => {
    const music = folder('music', [])
    const apple = folder('apple', [])
    writeFileSync(join(ud, 'settings.json'), JSON.stringify({ lastFolder: music }))
    const l = lib()
    const id = (await l.state()).sources[0].id
    await l.setEnabled(id, false)
    const s = await lib({ detectAppleMusic: async () => apple }).state()
    expect(s.sources.map((x) => [x.path, x.enabled])).toEqual([[music, false]])
  })

  it('reuses an existing v2 cache written before sourceId existed, tagging tracks with the source', async () => {
    const music = folder('music', ['a.mp3'])
    const f = join(music, 'a.mp3')
    const st = statSync(f)
    const old = { id: f, path: f, title: 'Old', artist: '', bpm: 120, key: '8A', durationSec: null, genre: null, year: null, album: null }
    writeFileSync(join(ud, 'cache.json'), JSON.stringify({ version: 2, entries: { [f]: { mtimeMs: st.mtimeMs, size: st.size, track: old } } }))
    const p = countingParser()
    const l = lib({ parser: p.parser })
    const id = added(await l.addSource(music)).sources[0].id
    const s = await l.scan()
    expect(p.calls).toEqual([])
    expect(s.library.tracks[0]).toMatchObject({ title: 'Old', sourceId: id })
  })

  it('tolerates corrupt settings, cache and snapshot files', async () => {
    const music = folder('music', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    const id = added(await l.addSource(music)).sources[0].id
    await l.scan()
    writeFileSync(join(ud, 'cache.json'), '{broken')
    writeFileSync(join(ud, 'snapshots', `${id}.json`), '{broken')
    expect((await lib().state()).library.tracks).toEqual([])
    writeFileSync(join(ud, 'settings.json'), '[1,2]')
    expect((await lib().state()).sources).toEqual([])
  })
})

describe('Libreria: brani attivi', () => {
  it('finds active tracks right after start, before any other call (anteprima subito disponibile)', async () => {
    const music = folder('music', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    added(await l.addSource(music))
    await l.scan()
    expect((await lib().activeTrack(join(music, 'a.mp3')))?.title).toBe('a.mp3')
    expect(await lib().activeTrack(join(dir, 'nope.mp3'))).toBeUndefined()
  })

  it('a disabled source contributes no tracks and its tracks are not active', async () => {
    const music = folder('music', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    const s = added(await l.addSource(music))
    await l.scan()
    const off = await l.setEnabled(s.sources[0].id, false)
    expect(off.library.tracks).toEqual([])
    expect(await l.activeTrack(join(music, 'a.mp3'))).toBeUndefined()
    const on = await l.setEnabled(s.sources[0].id, true)
    expect(paths(on)).toEqual([join(music, 'a.mp3')]) // lo snapshot è stato conservato
  })

  it('an unavailable source (disco staccato) is reported and excluded, and comes back when available', async () => {
    const music = folder('disk', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    added(await l.addSource(music))
    await l.scan()
    rmSync(music, { recursive: true })
    const gone = await l.state()
    expect(gone.sources[0].available).toBe(false)
    expect(gone.library.tracks).toEqual([])
    expect(gone.library.sources[0]).toMatchObject({ available: false })
    folder('disk', ['a.mp3'])
    expect(paths(await l.state())).toEqual([join(music, 'a.mp3')])
  })
})

describe('Libreria: rimozione e pulizia della cache', () => {
  const cacheKeys = (): string[] => Object.keys(JSON.parse(readFileSync(join(ud, 'cache.json'), 'utf8')).entries)

  it('removing a source drops its snapshot and its cache entries, and keeps the others', async () => {
    const a = folder('a', ['1.mp3'])
    const b = folder('b', ['2.mp3'])
    const l = lib({ parser: countingParser().parser })
    added(await l.addSource(a))
    const s = added(await l.addSource(b))
    await l.scan()
    const idA = s.sources.find((x) => x.path === a)!.id
    const after = await l.removeSource(idA)
    expect(after.sources.map((x) => x.path)).toEqual([b])
    expect(paths(after)).toEqual([join(b, '2.mp3')])
    expect(existsSync(join(ud, 'snapshots', `${idA}.json`))).toBe(false)
    expect(cacheKeys()).toEqual([join(b, '2.mp3')])
  })

  it('a completed scan drops cache entries of files that no longer exist', async () => {
    const music = folder('music', ['a.mp3', 'b.mp3'])
    const l = lib({ parser: countingParser().parser })
    added(await l.addSource(music))
    await l.scan()
    rmSync(join(music, 'b.mp3'))
    await l.scan()
    expect(cacheKeys()).toEqual([join(music, 'a.mp3')])
  })

  it('a disabled source keeps its cache entries', async () => {
    const music = folder('music', ['a.mp3'])
    const l = lib({ parser: countingParser().parser })
    const s = added(await l.addSource(music))
    await l.scan()
    await l.setEnabled(s.sources[0].id, false)
    await l.scan()
    expect(cacheKeys()).toEqual([join(music, 'a.mp3')])
  })
})

describe('Libreria: scansioni sovrapposte', () => {
  /** Parser che si blocca sui file di `blockDir` finché non si chiama release(). */
  function gatedParser(blockDir: string) {
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    let started!: () => void
    const firstBlocked = new Promise<void>((r) => (started = r))
    const calls: string[] = []
    const parser = async (p: string): Promise<RawTags> => {
      calls.push(p)
      if (p.startsWith(blockDir)) {
        started()
        await gate
      }
      return { title: 't' }
    }
    return { parser, calls, release, firstBlocked }
  }

  it('two scan() calls for the same sources read each file once', async () => {
    const music = folder('music', ['a.mp3', 'b.mp3', 'c.mp3'])
    const p = countingParser()
    const l = lib({ parser: p.parser })
    added(await l.addSource(music))
    const [s1, s2] = await Promise.all([l.scan(), l.scan()])
    expect(p.calls).toHaveLength(3)
    expect(paths(s1)).toEqual(paths(s2))
  })

  it('removing a source during its scan cancels only that source', async () => {
    const a = folder('a', ['1.mp3', '2.mp3', '3.mp3'])
    const b = folder('b', ['4.mp3'])
    const g = gatedParser(a)
    const l = lib({ parser: g.parser })
    added(await l.addSource(a))
    const s = added(await l.addSource(b))
    const scanning = l.scan()
    await g.firstBlocked
    await l.removeSource(s.sources.find((x) => x.path === a)!.id)
    g.release()
    const done = await scanning
    expect(done.sources.map((x) => x.path)).toEqual([b])
    expect(paths(done)).toEqual([join(b, '4.mp3')])
  })

  it('a source added during a scan is queued: work already done is not thrown away', async () => {
    const a = folder('a', ['1.mp3', '2.mp3'])
    const b = folder('b', ['3.mp3'])
    const g = gatedParser(a)
    const l = lib({ parser: g.parser })
    added(await l.addSource(a))
    const first = l.scan()
    await g.firstBlocked
    added(await l.addSource(b))
    const second = l.scan()
    g.release()
    const [, s2] = await Promise.all([first, second])
    expect(paths(s2)).toEqual([join(a, '1.mp3'), join(a, '2.mp3'), join(b, '3.mp3')])
    expect(g.calls.filter((c) => c.startsWith(a)).sort()).toEqual([join(a, '1.mp3'), join(a, '2.mp3')]) // nessuna rilettura
  })
})

describe('Libreria: scritture concorrenti', () => {
  it('fast toggles do not lose writes or leave temp files', async () => {
    const music = folder('music', [])
    const l = lib()
    const id = added(await l.addSource(music)).sources[0].id
    await Promise.all(Array.from({ length: 20 }, (_, i) => l.setEnabled(id, i % 2 === 1)))
    const saved = JSON.parse(readFileSync(join(ud, 'settings.json'), 'utf8'))
    expect(saved.sources[0].enabled).toBe(true) // l'ultimo toggle (i = 19)
    expect(readdirSync(ud).filter((f) => f.endsWith('.tmp'))).toEqual([])
  })
})
