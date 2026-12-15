import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, symlinkSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { Track } from '@shared/types'
import { encodeCrate, planCrates, sanitizeCrateName, exportPlaylist, hasSeratoProcess } from '../serato'

/** Decoder di test: rilegge una crate e restituisce versione e percorsi. */
function decodeCrate(buf: Buffer): { version: string; paths: string[] } {
  const dec = (b: Buffer): string => Buffer.from(b).swap16().toString('utf16le')
  const records: { tag: string; payload: Buffer }[] = []
  for (let o = 0; o < buf.length; ) {
    const tag = buf.toString('ascii', o, o + 4)
    const len = buf.readUInt32BE(o + 4)
    records.push({ tag, payload: buf.subarray(o + 8, o + 8 + len) })
    o += 8 + len
  }
  expect(records[0].tag).toBe('vrsn')
  const paths = records.slice(1).map((r) => {
    expect(r.tag).toBe('otrk')
    expect(r.payload.toString('ascii', 0, 4)).toBe('ptrk')
    const len = r.payload.readUInt32BE(4)
    expect(len + 8).toBe(r.payload.length) // otrk contiene solo ptrk
    return dec(r.payload.subarray(8, 8 + len))
  })
  return { version: dec(records[0].payload), paths }
}

const track = (path: string, title = 'T', artist = 'A', durationSec: number | null = 200): Track => ({
  id: path, path, title, artist, bpm: 124, key: '8A', durationSec, genre: null, year: null, album: null, sourceId: 's'
})

let home: string
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'tm-serato-')) })
afterEach(() => rmSync(home, { recursive: true, force: true }))

describe('encodeCrate', () => {
  it('has vrsn header, otrk/ptrk with correct lengths', () => {
    const buf = encodeCrate(['Users/x/a.mp3'])
    expect(buf.toString('ascii', 0, 4)).toBe('vrsn')
    const vLen = buf.readUInt32BE(4)
    expect(vLen).toBe('1.0/Serato ScratchLive Crate'.length * 2)
    const o = 8 + vLen
    expect(buf.toString('ascii', o, o + 4)).toBe('otrk')
    const ptrkLen = 'Users/x/a.mp3'.length * 2
    expect(buf.readUInt32BE(o + 4)).toBe(8 + ptrkLen)
    expect(buf.toString('ascii', o + 8, o + 12)).toBe('ptrk')
    expect(buf.readUInt32BE(o + 12)).toBe(ptrkLen)
    expect(buf.length).toBe(o + 16 + ptrkLen)
  })
  it('round-trips accents and emoji (surrogate pairs)', () => {
    const paths = ['Users/me/Música/è così 🎵.mp3', 'a/b.mp3']
    const out = decodeCrate(encodeCrate(paths))
    expect(out.version).toBe('1.0/Serato ScratchLive Crate')
    expect(out.paths).toEqual(paths)
  })
})

describe('sanitizeCrateName', () => {
  it('cleans names', () => {
    expect(sanitizeCrateName('a/b%%c')).toBe('abc')
    expect(sanitizeCrateName('x:y*z?"<>|\\w')).toBe('xyzw')
    expect(sanitizeCrateName('%:%')).toBe('Tune Matcher')
    expect(sanitizeCrateName('   ')).toBe('Tune Matcher')
    expect(sanitizeCrateName('///')).toBe('Tune Matcher')
    expect(sanitizeCrateName('..')).toBe('Tune Matcher')
    expect(sanitizeCrateName('a'.repeat(150))).toHaveLength(100)
    expect(sanitizeCrateName('  Mix 🎵 ')).toBe('Mix 🎵')
  })
})

describe('planCrates', () => {
  it('groups by volume', () => {
    const plan = planCrates(['/Volumes/USB/x/a.mp3', '/Users/me/b.mp3', '/Volumes/USB/c.mp3'], '/Users/me')
    expect(plan).toEqual([
      { seratoDir: '/Volumes/USB/_Serato_', entries: ['x/a.mp3', 'c.mp3'] },
      { seratoDir: '/Users/me/Music/_Serato_', entries: ['Users/me/b.mp3'] }
    ])
  })
})

describe('planCrates on Windows', () => {
  it('drops the drive letter, uses forward slashes and groups by drive', () => {
    const plan = planCrates(
      ['D:\\DJ\\House\\a.mp3', 'C:\\Users\\me\\Music\\b.mp3', 'd:\\c.mp3', 'c:\\Tracks\\d.mp3'],
      'C:\\Users\\me'
    )
    expect(plan).toEqual([
      { seratoDir: 'D:\\_Serato_', entries: ['DJ/House/a.mp3', 'c.mp3'] },
      { seratoDir: 'C:\\Users\\me\\Music\\_Serato_', entries: ['Users/me/Music/b.mp3', 'Tracks/d.mp3'] }
    ])
  })
})

describe('hasSeratoProcess', () => {
  it('finds Serato DJ in the tasklist output', () => {
    expect(hasSeratoProcess('"explorer.exe","1","Console","1","9 K"\r\n"Serato DJ Pro.exe","42","Console","1","9 K"\r\n')).toBe(true)
  })
  it('ignores other programs', () => {
    expect(hasSeratoProcess('"explorer.exe","1","Console","1","9 K"\r\n')).toBe(false)
    expect(hasSeratoProcess('"My Serato DJ notes.exe","1","Console","1","9 K"\r\n')).toBe(false)
  })
})

describe('exportPlaylist', () => {
  const crateFile = (n: string): string => join(home, 'Music', '_Serato_', 'Subcrates', `${n}.crate`)
  let tracks: Track[]
  beforeEach(() => {
    tracks = [track(join(home, 'è🎵.mp3'), 'Titolo', 'Artista', 183.4), track(join(home, 'b.mp3'), 'B', '', null)]
  })

  it('writes crate (decodable) and m3u', async () => {
    const res = await exportPlaylist('Mix/1', tracks, false, home)
    expect(res.status).toBe('ok')
    expect(res.crates).toEqual([crateFile('Mix1')])
    const dec = decodeCrate(readFileSync(crateFile('Mix1')))
    expect(dec.paths).toEqual(tracks.map((t) => t.path.replace(/^([a-z]:)?[\\/]/i, '').replaceAll('\\', '/')))
    const m3u = readFileSync(res.m3u!, 'utf8')
    expect(res.m3u).toBe(join(home, 'Music', 'Tune Matcher', 'Mix1.m3u'))
    expect(m3u).toBe(
      `#EXTM3U\n#EXTINF:183,Artista - Titolo\n${tracks[0].path}\n#EXTINF:-1,B\n${tracks[1].path}\n`
    )
    expect(readdirSync(join(home, 'Music', '_Serato_', 'Subcrates'))).toEqual(['Mix1.crate']) // niente .tmp
  })

  it('conflict: writes nothing and lists existing crates', async () => {
    mkdirSync(join(home, 'Music', '_Serato_', 'Subcrates'), { recursive: true })
    writeFileSync(crateFile('Mix'), 'ORIGINAL')
    const res = await exportPlaylist('Mix', tracks, false, home)
    expect(res.status).toBe('conflict')
    expect(res.crates).toEqual([crateFile('Mix')])
    expect(readFileSync(crateFile('Mix'), 'utf8')).toBe('ORIGINAL')
    expect(existsSync(join(home, 'Music', 'Tune Matcher'))).toBe(false)
  })

  it('overwrite=true replaces the existing crate', async () => {
    mkdirSync(join(home, 'Music', '_Serato_', 'Subcrates'), { recursive: true })
    writeFileSync(crateFile('Mix'), 'ORIGINAL')
    const res = await exportPlaylist('Mix', tracks, true, home)
    expect(res.status).toBe('ok')
    expect(decodeCrate(readFileSync(crateFile('Mix'))).paths).toHaveLength(2)
  })

  it('empty playlist → error', async () => {
    const res = await exportPlaylist('Mix', [], false, home)
    expect(res.status).toBe('error')
    expect(res.code).toBe('empty')
    expect(existsSync(join(home, 'Music'))).toBe(false)
  })

  it('empty name falls back to "Tune Matcher"', async () => {
    const res = await exportPlaylist('%%', tracks, false, home)
    expect(res.crates[0]).toBe(crateFile('Tune Matcher'))
  })
  it('path traversal in the name stays inside Subcrates and Tune Matcher', async () => {
    const res = await exportPlaylist('../../x', tracks, false, home)
    expect(res.status).toBe('ok')
    expect(res.crates).toEqual([crateFile('x')])
    expect(res.m3u).toBe(join(home, 'Music', 'Tune Matcher', 'x.m3u'))
    expect(sanitizeCrateName('..')).toBe('Tune Matcher')
    expect(sanitizeCrateName('CON')).toBe('Tune Matcher')
    expect(sanitizeCrateName('a\u0000b\u007fc')).toBe('abc')
  })

  it('refuses to replace a destination that is not a regular file', async () => {
    mkdirSync(crateFile('Dir'), { recursive: true })
    expect(await exportPlaylist('Dir', tracks, true, home)).toMatchObject({ status: 'error', code: 'unsafeTarget', crates: [] })
  })

  it('refuses to write through a symlinked destination', async () => {
    const sub = join(home, 'Music', '_Serato_', 'Subcrates')
    mkdirSync(sub, { recursive: true })
    const outside = join(home, 'outside.crate')
    writeFileSync(outside, 'keep')
    symlinkSync(outside, join(sub, 'Evil.crate'))
    const res = await exportPlaylist('Evil', tracks, true, home)
    expect(res.status).toBe('error')
    expect(res.code).toBe('unsafeTarget')
    expect(readFileSync(outside, 'utf8')).toBe('keep')
  })
})
