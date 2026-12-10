import { promises as fs } from 'fs'
import { join } from 'path'
import type { ScanResult, Source, Track } from '@shared/types'
import { migrateSources } from './sources'

export interface CacheEntry {
  mtimeMs: number
  size: number
  track: Track
}
/** Incrementare quando cambia la forma di Track: una cache con versione diversa viene ignorata. */
export const CACHE_VERSION = 3
export type ScanCache = Record<string, CacheEntry>

export interface Settings {
  /** Legacy (una sola cartella): usato solo per la migrazione verso `sources`. */
  lastFolder?: string
  sources?: Source[]
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8'))
    return parsed && typeof parsed === 'object' ? (parsed as T) : fallback
  } catch {
    return fallback
  }
}

async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
  await fs.mkdir(join(file, '..'), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data), 'utf8')
  await fs.rename(tmp, file)
}

export const loadCache = async (userDataDir: string): Promise<ScanCache> => {
  const file = await readJson<{ version?: number; entries?: ScanCache }>(join(userDataDir, 'cache.json'), {})
  return file.version === CACHE_VERSION && file.entries && typeof file.entries === 'object' ? file.entries : {}
}

export const saveCache = (userDataDir: string, cache: ScanCache): Promise<void> =>
  writeJsonAtomic(join(userDataDir, 'cache.json'), { version: CACHE_VERSION, entries: cache })

export const loadSettings = (userDataDir: string): Promise<Settings> =>
  readJson<Settings>(join(userDataDir, 'settings.json'), {})

export const saveSettings = (userDataDir: string, s: Settings): Promise<void> =>
  writeJsonAtomic(join(userDataDir, 'settings.json'), s)

// Cache condivisa in memoria (una per userData dir), caricata una sola volta.
const memCaches = new Map<string, Promise<ScanCache>>()
export function getSharedCache(userDataDir: string): Promise<ScanCache> {
  let p = memCaches.get(userDataDir)
  if (!p) memCaches.set(userDataDir, (p = loadCache(userDataDir)))
  return p
}
/** Solo per i test. */
export const resetSharedCache = (): void => memCaches.clear()

// Snapshot per sorgente (snapshots/<id>.json), per l'avvio istantaneo.
export const SNAPSHOT_VERSION = 2
interface SnapshotFile extends ScanResult {
  version: number
  savedAt: number
}

const snapshotFile = (userDataDir: string, sourceId: string): string =>
  join(userDataDir, 'snapshots', `${sourceId.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`)

export { sourceIdFor } from './sources'
export const saveSourceSnapshot = (userDataDir: string, sourceId: string, result: ScanResult): Promise<void> =>
  writeJsonAtomic(snapshotFile(userDataDir, sourceId), {
    version: SNAPSHOT_VERSION,
    root: result.root,
    tracks: result.tracks,
    skipped: result.skipped,
    savedAt: Date.now()
  } satisfies SnapshotFile)

export const removeSourceSnapshot = (userDataDir: string, sourceId: string): Promise<void> =>
  fs.rm(snapshotFile(userDataDir, sourceId), { force: true })

/** null se manca, è corrotto o ha un'altra versione. I brani vengono marcati con sourceId. */
export async function loadSourceSnapshot(userDataDir: string, sourceId: string): Promise<ScanResult | null> {
  const f = await readJson<Partial<SnapshotFile>>(snapshotFile(userDataDir, sourceId), {})
  if (f.version !== SNAPSHOT_VERSION || typeof f.root !== 'string') return null
  if (!Array.isArray(f.tracks) || !Array.isArray(f.skipped)) return null
  return {
    root: f.root,
    tracks: f.tracks.map((t) => ({ ...t, sourceId })),
    skipped: f.skipped.map((x) => ({ ...x, sourceId }))
  }
}

// Sorgenti
export const saveSources = async (userDataDir: string, sources: Source[]): Promise<void> =>
  saveSettings(userDataDir, { ...(await loadSettings(userDataDir)), sources })

/** Legge le sorgenti; se mancano le crea (migrazione da lastFolder + Apple Music) e le salva. */
export async function loadSources(userDataDir: string, appleMusicPath: string | null = null): Promise<Source[]> {
  const settings = await loadSettings(userDataDir)
  if (Array.isArray(settings.sources)) return settings.sources
  const sources = migrateSources(settings, appleMusicPath)
  await saveSources(userDataDir, sources)
  return sources
}
