import { promises as fs } from 'fs'
import { join } from 'path'
import type { ScanResult, Track } from '@shared/types'

export interface CacheEntry {
  mtimeMs: number
  size: number
  track: Track
}
/** Incrementare quando cambia la forma di Track: una cache con versione diversa viene ignorata. */
export const CACHE_VERSION = 2
export type ScanCache = Record<string, CacheEntry>

export interface Settings {
  lastFolder?: string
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

// Snapshot dell'ultima scansione (una sola root), per l'avvio istantaneo.
export const SNAPSHOT_VERSION = 1
interface SnapshotFile extends ScanResult {
  version: number
  savedAt: number
}

export const saveSnapshot = (userDataDir: string, result: ScanResult): Promise<void> =>
  writeJsonAtomic(join(userDataDir, 'snapshot.json'), {
    version: SNAPSHOT_VERSION,
    root: result.root,
    tracks: result.tracks,
    skipped: result.skipped,
    savedAt: Date.now()
  } satisfies SnapshotFile)

export async function loadSnapshot(userDataDir: string, root: string): Promise<ScanResult | null> {
  const f = await readJson<Partial<SnapshotFile>>(join(userDataDir, 'snapshot.json'), {})
  if (f.version !== SNAPSHOT_VERSION || f.root !== root) return null
  if (!Array.isArray(f.tracks) || !Array.isArray(f.skipped)) return null
  return { root: f.root, tracks: f.tracks, skipped: f.skipped }
}
