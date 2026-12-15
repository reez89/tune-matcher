import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import NodeID3 from 'node-id3'
import type { ScanResult, Track } from '@shared/types'
import { findMatches } from '@shared/match'
import { scanFolder } from '../scanner'
import { exportPlaylist } from '../serato'

// Frame MPEG1 Layer III 128 kbps 44.1 kHz (417 byte), ripetuto (come in scanner.test.ts).
function mp3Frames(n = 8): Buffer {
  const frame = Buffer.alloc(417)
  frame.set([0xff, 0xfb, 0x90, 0x00])
  return Buffer.concat(Array.from({ length: n }, () => frame))
}

/** Decoder di test della crate: record tag(4 ascii) + lunghezza uint32 BE + payload; ptrk in UTF-16BE. */
function decodeCratePaths(buf: Buffer): string[] {
  const dec = (b: Buffer): string => Buffer.from(b).swap16().toString('utf16le')
  const records: { tag: string; payload: Buffer }[] = []
  for (let o = 0; o < buf.length; ) {
    const tag = buf.toString('ascii', o, o + 4)
    const len = buf.readUInt32BE(o + 4)
    records.push({ tag, payload: buf.subarray(o + 8, o + 8 + len) })
    o += 8 + len
  }
  expect(records[0].tag).toBe('vrsn')
  return records.slice(1).map((r) => {
    expect(r.tag).toBe('otrk')
    expect(r.payload.toString('ascii', 0, 4)).toBe('ptrk')
    const len = r.payload.readUInt32BE(4)
    return dec(r.payload.subarray(8, 8 + len))
  })
}

// Fixture: 7 brani taggati, 1 senza chiave, 1 file corrotto.
const TAGGED = [
  { file: 'a.mp3', title: 'A', key: '8A', bpm: '124' },
  { file: 'b.mp3', title: 'B', key: '8B', bpm: '122' }, // relativa: ★★★
  { file: 'c.mp3', title: 'C', key: '9A', bpm: '126' }, // adiacente: ★★
  { file: 'd.mp3', title: 'D', key: '7A', bpm: '128' }, // adiacente: ★★
  { file: 'e.mp3', title: 'E', key: '3B', bpm: '124' }, // non armonica
  { file: 'f.mp3', title: 'F', key: '8A', bpm: '140' }, // BPM fuori tolleranza
  { file: 'g.mp3', title: 'G', key: '8A', bpm: '62' } // mezzo tempo (fattore 2): ★★★
]

let music: string
let home: string
let scan: ScanResult

beforeAll(async () => {
  music = mkdtempSync(join(tmpdir(), 'tm-e2e-music-'))
  home = mkdtempSync(join(tmpdir(), 'tm-e2e-home-'))
  for (const t of TAGGED) {
    const buf = NodeID3.write(
      { title: t.title, artist: 'Artist', initialKey: t.key, bpm: t.bpm },
      mp3Frames()
    ) as Buffer
    writeFileSync(join(music, t.file), buf)
  }
  // H: senza TKEY (key null), ma con BPM.
  writeFileSync(
    join(music, 'h.mp3'),
    NodeID3.write({ title: 'H', artist: 'Artist', bpm: '124' }, mp3Frames()) as Buffer
  )
  // Corrotto: non è audio.
  writeFileSync(join(music, 'bad.mp3'), Buffer.from('questo non è audio'))
  scan = await scanFolder(music)
})

afterAll(() => {
  rmSync(music, { recursive: true, force: true })
  rmSync(home, { recursive: true, force: true })
})

const byTitle = (title: string): Track => {
  const t = scan.tracks.find((x) => x.title === title)
  if (!t) throw new Error(`brano ${title} non trovato`)
  return t
}

describe('e2e: scan', () => {
  it('legge 8 brani (H con key null) e salta il file corrotto', () => {
    expect(scan.tracks).toHaveLength(8)
    expect(scan.tracks.map((t) => t.title).sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'])
    expect(byTitle('H').key).toBeNull()
    expect(byTitle('A')).toMatchObject({ key: '8A', bpm: 124 })
    expect(scan.skipped).toHaveLength(1)
    expect(scan.skipped[0].path).toBe(join(music, 'bad.mp3'))
  })
})

describe('e2e: match', () => {
  it('per A trova B, G, C, D nell’ordine ★★★ prima, escludendo E, F, H', () => {
    const matches = findMatches(byTitle('A'), scan.tracks, { tolerance: 0.06, energyBoost: false })
    expect(matches.map((m) => m.track.title)).toEqual(['G', 'B', 'C', 'D'])
    expect(matches.map((m) => m.stars)).toEqual([3, 3, 2, 2])

    const g = matches[0]
    expect(g).toMatchObject({ relation: 'same', factor: 2 })
    const b = matches[1]
    expect(b).toMatchObject({ relation: 'relative', factor: 1 })
    expect(matches[2]).toMatchObject({ relation: 'adjacent', factor: 1 })
    expect(matches[3]).toMatchObject({ relation: 'adjacent', factor: 1 })
  })
})

describe('e2e: export', () => {
  const selected = (): Track[] => [byTitle('A'), byTitle('B'), byTitle('G')]
  const crate = (): string => join(home, 'Music', '_Serato_', 'Subcrates', 'Test Mashup.crate')
  const m3uPath = (): string => join(home, 'Music', 'Tune Matcher', 'Test Mashup.m3u')

  it('scrive crate e m3u con i 3 percorsi nell’ordine dato', async () => {
    const tracks = selected()
    const res = await exportPlaylist('Test Mashup', tracks, false, home)
    expect(res.status).toBe('ok')
    expect(res.crates).toEqual([crate()])
    expect(res.m3u).toBe(m3uPath())

    expect(existsSync(crate())).toBe(true)
    const paths = decodeCratePaths(readFileSync(crate()))
    expect(paths).toEqual(tracks.map((t) => t.path.replace(/^([a-z]:)?[\\/]+/i, '').replaceAll('\\', '/')))
    expect(paths.every((p) => !p.startsWith('/'))).toBe(true)

    const lines = readFileSync(m3uPath(), 'utf8').split('\n')
    expect(lines[0]).toBe('#EXTM3U')
    expect(lines.filter((l) => l && !l.startsWith('#'))).toEqual(tracks.map((t) => t.path))
  })

  it('seconda chiamata senza overwrite → conflict', async () => {
    const res = await exportPlaylist('Test Mashup', selected(), false, home)
    expect(res.status).toBe('conflict')
    expect(res.crates).toEqual([crate()])
    expect(res.m3u).toBe(m3uPath())
  })
})
