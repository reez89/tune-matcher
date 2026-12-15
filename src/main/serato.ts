import { promises as fs } from 'fs'
import { execFile } from 'child_process'
import { homedir } from 'os'
import { randomBytes } from 'crypto'
import { dirname, join, posix, relative, isAbsolute, sep, win32 } from 'path'
import type { ExportResult, Track } from '@shared/types'

const CRATE_VERSION = '1.0/Serato ScratchLive Crate'
const DEFAULT_NAME = 'Tune Matcher'

const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i

export function sanitizeCrateName(n: string): string {
  // separatori, caratteri riservati, controlli C0/C1/DEL e bidi/zero-width
  let s = n.normalize('NFC').replace(/[/\\:*?"<>|\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
  while (s.includes('%%')) s = s.replace(/%%/g, '')
  s = s.trim().replace(/^\.+/, '').replace(/[. ]+$/, '').trim()
  s = Array.from(s).slice(0, 100).join('').trim() // niente coppie surrogate spezzate
  if (!s || RESERVED.test(s)) return DEFAULT_NAME
  return s
}

/** Destinazione su cui non è sicuro scrivere (fuori dalla cartella prevista, symlink, non un file). */
class UnsafeTargetError extends Error {}

const errorResult = (crates: string[], e: unknown): ExportResult => ({
  status: 'error',
  crates,
  code: e instanceof UnsafeTargetError ? 'unsafeTarget' : 'failed',
  detail: e instanceof Error ? e.message : String(e)
})

/** Il percorso risolto deve stare dentro `base` (difesa in profondità contro il path traversal). */
export function assertInside(base: string, file: string): void {
  const rel = relative(base, file)
  if (rel === '' || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) {
    throw new UnsafeTargetError(file)
  }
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

const WIN_PATH = /^([a-z]):[\\/]+(.+)$/i

/** Volume di un brano e percorso relativo al volume; `root` null = disco di sistema. */
function splitVolume(p: string, home: string): { root: string | null; entry: string } {
  const win = WIN_PATH.exec(p)
  if (win) {
    const drive = win[1].toUpperCase()
    const isHomeDrive = home.slice(0, 2).toUpperCase() === `${drive}:`
    return { root: isHomeDrive ? null : `${drive}:\\`, entry: win[2].replace(/\\/g, '/') }
  }
  const mac = /^\/Volumes\/(?!\.{1,2}\/)([^/]+)\/(.+)$/.exec(p)
  return mac ? { root: `/Volumes/${mac[1]}`, entry: mac[2] } : { root: null, entry: p.replace(/^\/+/, '') }
}

/**
 * Raggruppa per volume (ordine di prima comparsa). Entry nello stesso ordine di input.
 * Nelle crate i percorsi sono relativi al volume e con `/`, anche su Windows (niente lettera del disco).
 */
export function planCrates(absPaths: string[], home: string): CratePlan[] {
  const paths = WIN_PATH.test(home) ? win32 : posix
  const groups = new Map<string, CratePlan>()
  for (const p of absPaths) {
    const { root, entry } = splitVolume(p, home)
    const seratoDir = root ? paths.join(root, '_Serato_') : paths.join(home, 'Music', '_Serato_')
    let g = groups.get(seratoDir)
    if (!g) groups.set(seratoDir, (g = { seratoDir, entries: [] }))
    g.entries.push(entry)
  }
  return [...groups.values()]
}

/** lstat: non segue i symlink (un link pendente conta come esistente). */
const exists = (p: string): Promise<boolean> =>
  fs.lstat(p).then(() => true, () => false)

/** Rifiuta destinazioni che sono symlink o non file regolari (il file) / symlink (la cartella finale). */
async function assertSafeTarget(file: string): Promise<void> {
  const dir = dirname(file)
  const d = await fs.lstat(dir).catch(() => null)
  if (d && (d.isSymbolicLink() || !d.isDirectory())) throw new UnsafeTargetError(dir)
  const f = await fs.lstat(file).catch(() => null)
  if (f && !f.isFile()) throw new UnsafeTargetError(file)
}

async function writeAtomic(file: string, data: Buffer | string): Promise<void> {
  await fs.mkdir(dirname(file), { recursive: true })
  await assertSafeTarget(file)
  const tmp = `${file}.${randomBytes(6).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, data, { flag: 'wx', mode: 0o644 }) // wx: fallisce se tmp esiste (anche symlink)
    await assertSafeTarget(file)
    await fs.rename(tmp, file)
  } catch (e) {
    await fs.rm(tmp, { force: true })
    throw e
  }
}

function buildM3u(tracks: Track[]): string {
  const clean = (s: string): string => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim()
  const lines = ['#EXTM3U']
  for (const t of tracks) {
    const label = t.artist ? `${clean(t.artist)} - ${clean(t.title)}` : clean(t.title)
    const dur = t.durationSec != null && t.durationSec >= 0 ? Math.round(t.durationSec) : -1
    lines.push(`#EXTINF:${dur},${label}`, clean(t.path))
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
    return { status: 'error', crates: [], code: 'empty' }
  }
  const safeName = sanitizeCrateName(name)
  const plans = planCrates(tracks.map((t) => t.path), home)
  const targets = plans.map((p) => ({
    file: join(p.seratoDir, 'Subcrates', `${safeName}.crate`),
    data: encodeCrate(p.entries)
  }))
  const m3uBase = join(home, 'Music', 'Tune Matcher')
  const m3uPath = join(m3uBase, `${safeName}.m3u`)
  try {
    plans.forEach((p, i) => assertInside(join(p.seratoDir, 'Subcrates'), targets[i].file))
    assertInside(m3uBase, m3uPath)
  } catch (e) {
    return errorResult([], e)
  }

  if (!overwrite) {
    const existing: string[] = []
    for (const t of targets) if (await exists(t.file)) existing.push(t.file)
    const m3uExists = await exists(m3uPath)
    if (existing.length > 0 || m3uExists) {
      return {
        status: 'conflict',
        crates: existing,
        ...(m3uExists ? { m3u: m3uPath } : {})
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
    return errorResult(written, e)
  }
  return { status: 'ok', crates: written, m3u: m3uPath }
}

/** Cerca Serato DJ (Pro, Lite) nell'output CSV di `tasklist`. */
export const hasSeratoProcess = (tasklistCsv: string): boolean => /^"Serato DJ/im.test(tasklistCsv)

export function isSeratoRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      const tasklist = win32.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tasklist.exe')
      execFile(tasklist, ['/FO', 'CSV', '/NH'], { windowsHide: true }, (err, stdout) => resolve(!err && hasSeratoProcess(stdout)))
      return
    }
    execFile('pgrep', ['-if', 'Serato DJ'], (err) => resolve(!err))
  })
}
