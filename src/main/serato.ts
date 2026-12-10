import { promises as fs } from 'fs'
import { execFile } from 'child_process'
import { homedir } from 'os'
import { dirname, join } from 'path'
import type { ExportResult, Track } from '@shared/types'

const CRATE_VERSION = '1.0/Serato ScratchLive Crate'
const DEFAULT_NAME = 'Tune Matcher'

export function sanitizeCrateName(n: string): string {
  let s = n.replace(/[/\\:*?"<>|\u0000-\u001f]/g, '')
  while (s.includes('%%')) s = s.replace(/%%/g, '')
  s = s.trim().replace(/^\.+/, '').trim().slice(0, 100).trim()
  return s || DEFAULT_NAME
}

function utf16be(s: string): Buffer {
  return Buffer.from(s, 'utf16le').swap16()
}

function record(tag: string, payload: Buffer): Buffer {
  const head = Buffer.alloc(8)
  head.write(tag, 0, 4, 'ascii')
  head.writeUInt32BE(payload.length, 4)
  return Buffer.concat([head, payload])
}

export function encodeCrate(paths: string[]): Buffer {
  return Buffer.concat([
    record('vrsn', utf16be(CRATE_VERSION)),
    ...paths.map((p) => record('otrk', record('ptrk', utf16be(p))))
  ])
}

export interface CratePlan {
  /** Cartella `_Serato_` (le crate vanno in `<seratoDir>/Subcrates/<nome>.crate`). */
  seratoDir: string
  entries: string[]
}

/** Raggruppa per volume (ordine di prima comparsa). Entry nello stesso ordine di input. */
export function planCrates(absPaths: string[], home: string): CratePlan[] {
  const groups = new Map<string, CratePlan>()
  for (const p of absPaths) {
    const m = /^\/Volumes\/([^/]+)\/(.+)$/.exec(p)
    const seratoDir = m ? `/Volumes/${m[1]}/_Serato_` : join(home, 'Music', '_Serato_')
    const entry = m ? m[2] : p.replace(/^\/+/, '')
    let g = groups.get(seratoDir)
    if (!g) groups.set(seratoDir, (g = { seratoDir, entries: [] }))
    g.entries.push(entry)
  }
  return [...groups.values()]
}

const exists = (p: string): Promise<boolean> =>
  fs.access(p).then(() => true, () => false)

async function writeAtomic(file: string, data: Buffer | string): Promise<void> {
  await fs.mkdir(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  try {
    await fs.writeFile(tmp, data)
    await fs.rename(tmp, file)
  } catch (e) {
    await fs.rm(tmp, { force: true })
    throw e
  }
}

function buildM3u(tracks: Track[]): string {
  const clean = (s: string): string => s.replace(/[\r\n]+/g, ' ').trim()
  const lines = ['#EXTM3U']
  for (const t of tracks) {
    const label = t.artist ? `${clean(t.artist)} - ${clean(t.title)}` : clean(t.title)
    const dur = t.durationSec != null && t.durationSec >= 0 ? Math.round(t.durationSec) : -1
    lines.push(`#EXTINF:${dur},${label}`, t.path)
  }
  return lines.join('\n') + '\n'
}

export async function exportPlaylist(
  name: string,
  tracks: Track[],
  overwrite: boolean,
  home: string = homedir()
): Promise<ExportResult> {
  if (tracks.length === 0) {
    return { status: 'error', crates: [], message: 'La playlist è vuota' }
  }
  const safeName = sanitizeCrateName(name)
  const plans = planCrates(tracks.map((t) => t.path), home)
  const targets = plans.map((p) => ({
    file: join(p.seratoDir, 'Subcrates', `${safeName}.crate`),
    data: encodeCrate(p.entries)
  }))
  const m3uPath = join(home, 'Music', 'Tune Matcher', `${safeName}.m3u`)

  if (!overwrite) {
    const existing: string[] = []
    for (const t of targets) if (await exists(t.file)) existing.push(t.file)
    const m3uExists = await exists(m3uPath)
    if (existing.length > 0 || m3uExists) {
      return {
        status: 'conflict',
        crates: existing,
        ...(m3uExists ? { m3u: m3uPath } : {}),
        message: 'Esiste già un file con questo nome'
      }
    }
  }

  const written: string[] = []
  try {
    for (const t of targets) {
      await writeAtomic(t.file, t.data)
      written.push(t.file)
    }
    await writeAtomic(m3uPath, buildM3u(tracks))
  } catch (e) {
    return { status: 'error', crates: written, message: (e as Error).message }
  }
  return { status: 'ok', crates: written, m3u: m3uPath }
}

export function isSeratoRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('pgrep', ['-if', 'Serato DJ'], (err) => resolve(!err))
  })
}
