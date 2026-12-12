import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, writeFileSync, symlinkSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { serveAudio, parseRange, mimeFor } from '../audio'

let dir: string
let file: string
let link: string
let linked = false // su Windows creare symlink richiede permessi speciali
const lookup = (id: string): string | undefined => ({ f: file, l: link })[id]

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'tm-audio-'))
  file = join(dir, 'a.mp3')
  link = join(dir, 'link.mp3')
  writeFileSync(file, Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 256)))
  try {
    symlinkSync(file, link)
    linked = true
  } catch {
    /* il test del symlink viene saltato */
  }
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const bytes = async (r: Response): Promise<Buffer> => Buffer.from(await r.arrayBuffer())

describe('serveAudio', () => {
  it('bytes=0-99 → 206, 100 bytes', async () => {
    const r = await serveAudio('f', 'bytes=0-99', lookup)
    expect(r.status).toBe(206)
    expect(r.headers.get('Content-Range')).toBe('bytes 0-99/1000')
    expect(r.headers.get('Content-Length')).toBe('100')
    expect(r.headers.get('Accept-Ranges')).toBe('bytes')
    expect(r.headers.get('Content-Type')).toBe('audio/mpeg')
    expect((await bytes(r)).length).toBe(100)
  })
  it('bytes=900- → last 100 bytes with correct content', async () => {
    const r = await serveAudio('f', 'bytes=900-', lookup)
    expect(r.status).toBe(206)
    const b = await bytes(r)
    expect(b.length).toBe(100)
    expect(b[0]).toBe(900 % 256)
  })
  it('bytes=2000- → 416', async () => {
    const r = await serveAudio('f', 'bytes=2000-', lookup)
    expect(r.status).toBe(416)
    expect(r.headers.get('Content-Range')).toBe('bytes */1000')
  })
  it('no range → 200, full file', async () => {
    const r = await serveAudio('f', null, lookup)
    expect(r.status).toBe(200)
    expect((await bytes(r)).length).toBe(1000)
  })
  it('unknown id → 404', async () => {
    expect((await serveAudio('nope', null, lookup)).status).toBe(404)
  })
  it('symlink → 404', async (ctx) => {
    if (!linked) ctx.skip()
    expect((await serveAudio('l', null, lookup)).status).toBe(404)
  })
  it('accepts an async lookup (Libreria.activeTrack)', async () => {
    const r = await serveAudio('f', 'bytes=0-9', async (id) => lookup(id))
    expect(r.status).toBe(206)
    expect((await serveAudio('nope', null, async () => undefined)).status).toBe(404)
  })
  it('missing file → 404', async () => {
    expect((await serveAudio('x', null, () => join(dir, 'gone.mp3'))).status).toBe(404)
  })
})

describe('parseRange / mimeFor', () => {
  it('handles edge cases', () => {
    expect(parseRange(null, 10)).toBeNull()
    expect(parseRange('bytes=-4', 10)).toEqual({ start: 6, end: 9 })
    expect(parseRange('bytes=2-100', 10)).toEqual({ start: 2, end: 9 })
    expect(parseRange('bytes=5-2', 10)).toBe('invalid')
    expect(parseRange('bytes=0-1,3-4', 10)).toBe('invalid')
    expect(parseRange('garbage', 10)).toBe('invalid')
    expect(parseRange('bytes=-', 10)).toBe('invalid')
  })
  it('mime by extension', () => {
    expect(mimeFor('/a/b.M4A')).toBe('audio/mp4')
    expect(mimeFor('x.aac')).toBe('audio/mp4')
    expect(mimeFor('x.flac')).toBe('audio/flac')
    expect(mimeFor('x.wav')).toBe('audio/wav')
    expect(mimeFor('x.aif')).toBe('audio/aiff')
    expect(mimeFor('x.aiff')).toBe('audio/aiff')
  })
})
