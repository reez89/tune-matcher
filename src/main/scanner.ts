import { promises as fs } from 'fs'
import { basename, extname, join } from 'path'
import type { ScanResult, Track } from '@shared/types'
import { normalizeKey } from '@shared/camelot'

export interface CacheEntry {
  mtimeMs: number
  size: number
  track: Track
}
/** Cache dei tag per percorso: un file con stessi mtime e dimensione non viene riletto. */
export type ScanCache = Record<string, CacheEntry>

const EXTENSIONS = new Set(['.mp3', '.m4a', '.aac', '.flac', '.aiff', '.aif', '.wav'])
const DRM_REASON = 'protetto da DRM (acquisto iTunes pre-2009): non utilizzabile in Serato'
const CONCURRENCY = 8
const PROGRESS_INTERVAL_MS = 100

export interface RawTags {
  title?: string
  artist?: string
  bpm?: number
  key?: string
  durationSec?: number
  genres?: string[]
  year?: number
  date?: string
  album?: string
}
export type TagParser = (path: string) => Promise<RawTags>

export interface ScanOptions {
  cache?: ScanCache
  parser?: TagParser
  /** Annulla la scansione (la cache già riempita viene comunque salvata). */
  signal?: AbortSignal
  /** Sorgente a cui appartengono i brani letti. */
  sourceId?: string
  /** Salvataggio progressivo della cache (deve essere atomico). Chiamato anche a fine scansione/interruzione. */
  persist?: (cache: ScanCache) => Promise<void>
  persistEveryMs?: number
  persistEveryNew?: number
}

const UNRECOGNIZED = 'formato audio non riconosciuto'
const MIN_VERIFIED_SAMPLES = 4000 // ~4 frame MPEG consecutivi

/**
 * Fallback per la chiave: Serato scrive `----:com.apple.iTunes:initialkey` negli m4a, ma
 * music-metadata lo mappa in common.key solo con quel case esatto. Cerca nei tag nativi, case-insensitive.
 */
export function keyFromNative(native: Record<string, { id: string; value: unknown }[]> | undefined): string | undefined {
  for (const tags of Object.values(native ?? {})) {
    for (const t of tags) {
      if (!/(^|:)initialkey$/i.test(t.id)) continue
      const v = Array.isArray(t.value) ? t.value[0] : t.value
      const str = typeof v === 'string' ? v : v instanceof Uint8Array ? Buffer.from(v).toString('utf8') : undefined
      if (str?.trim()) return str.trim()
    }
  }
  return undefined
}

/**
 * Parser di default: music-metadata (solo ESM → import dinamico, funziona anche dal main CJS).
 * Regola di scarto ("formato audio non riconosciuto"): il parse lancia, oppure non c'è alcuna
 * prova di audio (container, codec e sampleRate assenti), oppure — per i formati riconosciuti
 * solo per euristica di sync (MPEG/ADTS) e senza tag — un secondo parse completo non trova
 * almeno ~4 frame consecutivi con durata > 0 (i byte casuali spesso imitano un sync isolato).
 */
export const defaultParser: TagParser = async (path) => {
  const { parseFile } = await import('music-metadata')
  try {
    const meta = await parseFile(path, { duration: false, skipCovers: true })
    const f = meta.format
    if (!f.container && !f.codec && !f.sampleRate) throw new Error(UNRECOGNIZED)
    let durationSec = f.duration
    const heuristic = f.container === 'MPEG' || f.container?.startsWith('ADTS')
    if (heuristic && (f.tagTypes?.length ?? 0) === 0) {
      const full = (await parseFile(path, { duration: true, skipCovers: true })).format
      if (!full.sampleRate || !(full.duration && full.duration > 0) || (full.numberOfSamples ?? 0) < MIN_VERIFIED_SAMPLES) {
        throw new Error(UNRECOGNIZED)
      }
      durationSec = full.duration
    }
    return {
      title: meta.common.title,
      artist: meta.common.artist,
      bpm: meta.common.bpm,
      key: meta.common.key ?? keyFromNative(meta.native),
      durationSec,
      genres: meta.common.genres,
      year: meta.common.year,
      date: meta.common.date,
      album: meta.common.album
    }
  } catch {
    throw new Error(UNRECOGNIZED)
  }
}

async function walk(
  dir: string,
  files: string[],
  skipped: { path: string; reason: string }[],
  signal?: AbortSignal
): Promise<void> {
  signal?.throwIfAborted()
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch (e) {
    skipped.push({ path: dir, reason: (e as Error).message })
    return
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue // nascosti e "._*"
    const full = join(dir, entry.name)
    if (entry.isDirectory()) await walk(full, files, skipped, signal)
    else if (entry.isFile() && extname(entry.name).toLowerCase() === '.m4p') {
      skipped.push({ path: full, reason: DRM_REASON })
    } else if (entry.isFile() && EXTENSIONS.has(extname(entry.name).toLowerCase())) files.push(full)
  }
}

function plausibleYear(n: number | undefined): number | null {
  return typeof n === 'number' && Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : null
}

function toTrack(path: string, raw: RawTags, sourceId: string): Track {
  const bpm = typeof raw.bpm === 'number' && raw.bpm > 0 ? Math.round(raw.bpm * 10) / 10 : null
  return {
    id: path,
    path,
    title: raw.title?.trim() || basename(path, extname(path)),
    artist: raw.artist?.trim() || '',
    bpm,
    key: normalizeKey(raw.key),
    durationSec: typeof raw.durationSec === 'number' ? Math.round(raw.durationSec) : null,
    genre: raw.genres?.[0]?.trim() || null,
    year: plausibleYear(raw.year) ?? plausibleYear(Number(/^\d{4}/.exec(raw.date ?? '')?.[0])),
    album: raw.album?.trim() || null,
    sourceId
  }
}

export async function scanFolder(
  root: string,
  onProgress?: (done: number, total: number) => void,
  options: ScanOptions = {}
): Promise<ScanResult> {
  const parser = options.parser ?? defaultParser
  const { cache, signal, persist } = options
  const sourceId = options.sourceId ?? ''
  const everyMs = options.persistEveryMs ?? 10_000
  const everyNew = options.persistEveryNew ?? 500

  // Salvataggi serializzati; uno ogni `everyMs` o `everyNew` voci nuove.
  let saving: Promise<void> = Promise.resolve()
  let dirty = false
  let newSince = 0
  let lastPersist = Date.now()
  const flush = (): Promise<void> => {
    if (!persist || !cache || !dirty) return saving
    dirty = false
    newSince = 0
    lastPersist = Date.now()
    saving = saving.then(() => persist(cache)).catch(() => undefined)
    return saving
  }

  try {
    const files: string[] = []
    const skipped: { path: string; reason: string }[] = []
    await walk(root, files, skipped, signal)
    files.sort()

    const total = files.length
    const results: (Track | null)[] = new Array(total).fill(null)
    let done = 0
    let lastEmit = 0
    const emit = (force: boolean): void => {
      if (!onProgress) return
      const now = Date.now()
      if (force || now - lastEmit >= PROGRESS_INTERVAL_MS) {
        lastEmit = now
        onProgress(done, total)
      }
    }
    emit(true)

    let next = 0
    const worker = async (): Promise<void> => {
      while (next < total) {
        signal?.throwIfAborted()
        const i = next++
        const path = files[i]
        try {
          const st = await fs.stat(path)
          const hit = cache?.[path]
          if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) {
            results[i] = { ...hit.track, sourceId }
          } else {
            const track = toTrack(path, await parser(path), sourceId)
            results[i] = track
            if (cache) {
              cache[path] = { mtimeMs: st.mtimeMs, size: st.size, track }
              dirty = true
              if (++newSince >= everyNew || Date.now() - lastPersist >= everyMs) void flush()
            }
          }
        } catch (e) {
          if (signal?.aborted) throw e
          skipped.push({ path, reason: (e as Error).message })
        }
        done++
        emit(done === total)
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, total) }, worker))

    return {
      root,
      tracks: results.filter((t): t is Track => t !== null),
      skipped: skipped.map((x) => ({ ...x, sourceId }))
    }
  } finally {
    await flush() // anche su errore/abort: le voci già lette restano su disco
  }
}
