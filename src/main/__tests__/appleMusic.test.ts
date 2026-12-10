import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { detectAppleMusicFolder, APPLE_MUSIC_CANDIDATES } from '../appleMusic'

let home: string
beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'tm-home-')) })
afterEach(() => rmSync(home, { recursive: true, force: true }))

describe('detectAppleMusicFolder', () => {
  it('returns null when nothing exists', async () => {
    expect(await detectAppleMusicFolder(home)).toBeNull()
  })
  it.each(APPLE_MUSIC_CANDIDATES.map((c) => [c.join('/'), c]))('detects %s', async (_n, parts) => {
    const p = join(home, ...parts)
    mkdirSync(p, { recursive: true })
    expect(await detectAppleMusicFolder(home)).toBe(p)
  })
  it('prefers earlier candidates', async () => {
    mkdirSync(join(home, 'Music', 'iTunes', 'iTunes Media'), { recursive: true })
    mkdirSync(join(home, 'Music', 'Music', 'Media'), { recursive: true })
    expect(await detectAppleMusicFolder(home)).toBe(join(home, 'Music', 'Music', 'Media'))
  })
  it('ignores a candidate that is a file', async () => {
    mkdirSync(join(home, 'Music', 'Music'), { recursive: true })
    writeFileSync(join(home, 'Music', 'Music', 'Media.localized'), 'x')
    expect(await detectAppleMusicFolder(home)).toBeNull()
  })
})
