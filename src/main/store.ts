import { promises as fs } from 'fs'
import { join } from 'path'
import type { Track } from '@shared/types'

export interface CacheEntry {
  mtimeMs: number
  size: number
  track: Track
}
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

export const loadCache = (userDataDir: string): Promise<ScanCache> =>
  readJson<ScanCache>(join(userDataDir, 'cache.json'), {})

export const saveCache = (userDataDir: string, cache: ScanCache): Promise<void> =>
  writeJsonAtomic(join(userDataDir, 'cache.json'), cache)

export const loadSettings = (userDataDir: string): Promise<Settings> =>
  readJson<Settings>(join(userDataDir, 'settings.json'), {})

export const saveSettings = (userDataDir: string, s: Settings): Promise<void> =>
  writeJsonAtomic(join(userDataDir, 'settings.json'), s)
