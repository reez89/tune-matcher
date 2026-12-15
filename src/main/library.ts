import { promises as fs } from 'fs'
import { randomBytes } from 'crypto'
import { dirname, join, resolve, sep } from 'path'
import type { AddSourceError, LibraryState, ScanProgress, ScanResult, Source, Track } from '@shared/types'
import { scanFolder, type ScanCache, type TagParser } from './scanner'
import { addSourceToList, mergeLibrary, migrateSources } from './sources'

/** Versione del formato su disco di cache e snapshot: incrementare quando cambia la forma di Track. */
export const FORMAT_VERSION = 2

export interface LibraryDeps {
  /** Cartella dove salvare impostazioni, cache dei tag e snapshot. */
  userDataDir: string
  /** Cartella media dell'app Musica, se esiste (decide il tipo 'appleMusic' di una sorgente). */
  detectAppleMusic: () => Promise<string | null>
  /** Lettore dei tag (default: music-metadata). */
  parser?: TagParser
}

/**
 * La Libreria: sorgenti, loro brani, scansioni e salvataggi.
 * Ogni metodo aspetta da sé il caricamento iniziale. Le modifiche restituiscono lo stato completo.
 */
export interface Library {
  /** Sorgenti con disponibilità + unione dei brani delle sorgenti attive. Ricontrolla i dischi. */
  state(): Promise<LibraryState>
  addSource(path: string): Promise<LibraryState | { error: AddSourceError }>
  /** Annulla la sua scansione in corso, cancella snapshot e voci della cache. */
  removeSource(id: string): Promise<LibraryState>
  /** Disabilitare annulla la sua scansione in corso; snapshot e cache restano. */
  setEnabled(id: string, enabled: boolean): Promise<LibraryState>
  /**
   * Scansiona le sorgenti attive, una alla volta. Una sorgente già in scansione non riparte;
   * una sorgente non più attiva viene annullata. Risolve quando tutte quelle richieste sono finite.
   */
  scan(onProgress?: (p: ScanProgress) => void): Promise<LibraryState>
  /** Brano attivo con questo id (anteprima ed export); undefined se non c'è o non è attivo. */
  activeTrack(id: string): Promise<Track | undefined>
}

interface Settings {
  /** Legacy (una sola cartella): usato solo per la migrazione verso `sources`. */
  lastFolder?: string
  sources?: Source[]
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const isDir = (p: string): Promise<boolean> => fs.stat(p).then((s) => s.isDirectory(), () => false)
const withSep = (p: string): string => (p.endsWith(sep) ? p : p + sep)
const isInside = (root: string, p: string): boolean => resolve(p).startsWith(withSep(resolve(root)))

async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'))
  } catch {
    return null
  }
}

/** Operazioni su file serializzate per percorso: due scritture dello stesso file non si sovrappongono mai. */
function fileQueue() {
  const queues = new Map<string, Promise<void>>()
  const enqueue = (file: string, op: () => Promise<void>): Promise<void> => {
    const next = (queues.get(file) ?? Promise.resolve()).catch(() => undefined).then(op)
    queues.set(file, next)
    return next
  }
  return {
    /** Scrittura atomica; `data` viene letto al momento della scrittura (salva lo stato più recente). */
    writeJson: (file: string, data: () => unknown): Promise<void> =>
      enqueue(file, async () => {
        await fs.mkdir(dirname(file), { recursive: true })
        const tmp = `${file}.${randomBytes(6).toString('hex')}.tmp`
        try {
          await fs.writeFile(tmp, JSON.stringify(data()), 'utf8')
          await fs.rename(tmp, file)
        } catch (e) {
          await fs.rm(tmp, { force: true })
          throw e
        }
      }),
    remove: (file: string): Promise<void> => enqueue(file, () => fs.rm(file, { force: true }))
  }
}

export function createLibrary(deps: LibraryDeps): Library {
  const { userDataDir } = deps
  const settingsFile = join(userDataDir, 'settings.json')
  const cacheFile = join(userDataDir, 'cache.json')
  const snapshotFile = (id: string): string => join(userDataDir, 'snapshots', `${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`)
  const files = fileQueue()

  let settings: Settings = {}
  let sources: Source[] = []
  let cache: ScanCache = {}
  const results = new Map<string, ScanResult>() // ultimo risultato (snapshot o scansione) per sorgente
  let active = new Map<string, Track>()
  let refreshSeq = 0

  const saveSettings = (): Promise<void> => files.writeJson(settingsFile, () => ({ ...settings, sources }))
  const saveCache = (): Promise<void> => files.writeJson(cacheFile, () => ({ version: FORMAT_VERSION, entries: cache }))

  const pruneCache = (root: string, keep: Set<string> = new Set()): void => {
    for (const p of Object.keys(cache)) if (isInside(root, p) && !keep.has(p)) delete cache[p]
  }
  const has = (id: string): boolean => sources.some((s) => s.id === id)

  async function loadSnapshot(s: Source): Promise<ScanResult | null> {
    const f = await readJson(snapshotFile(s.id))
    if (!isObject(f) || f.version !== FORMAT_VERSION || f.root !== s.path) return null
    if (!Array.isArray(f.tracks) || !Array.isArray(f.skipped)) return null
    // Difesa: uno snapshot alterato non può far entrare file fuori dalla sorgente.
    return {
      root: s.path,
      tracks: (f.tracks as Track[]).filter((t) => isInside(s.path, t.path)).map((t) => ({ ...t, sourceId: s.id })),
      skipped: (f.skipped as ScanResult['skipped'])
        .filter((x) => isInside(s.path, x.path))
        .map((x) => ({ ...x, sourceId: s.id }))
    }
  }

  async function load(): Promise<void> {
    const raw = await readJson(settingsFile)
    settings = isObject(raw) ? (raw as Settings) : {}
    if (Array.isArray(settings.sources)) {
      sources = settings.sources
    } else {
      sources = migrateSources(settings, await deps.detectAppleMusic())
      await saveSettings()
    }
    const c = await readJson(cacheFile)
    cache = isObject(c) && c.version === FORMAT_VERSION && isObject(c.entries) ? (c.entries as ScanCache) : {}
    await Promise.all(
      sources.map(async (s) => {
        const snap = await loadSnapshot(s)
        if (snap) results.set(s.id, snap)
      })
    )
  }

  /** Ricalcola disponibilità, Libreria e indice dei brani attivi. Unico punto in cui si controllano i dischi. */
  async function refresh(): Promise<LibraryState> {
    const seq = ++refreshSeq
    const infos = await Promise.all(sources.map(async (s) => ({ ...s, available: await isDir(s.path) })))
    const library = mergeLibrary(infos.map((s) => ({ source: s, available: s.available, result: results.get(s.id) ?? null })))
    if (seq === refreshSeq) active = new Map(library.tracks.map((t) => [t.id, t]))
    return { sources: infos, library }
  }

  const ready = load().then(() => refresh()).then(() => undefined)
  ready.catch(() => undefined) // l'errore arriva a chi chiama i metodi

  // Scansioni: una coda, un job per sorgente.
  interface Job { controller: AbortController; done: Promise<void> }
  const jobs = new Map<string, Job>()
  let chain: Promise<void> = Promise.resolve()
  const listeners = new Set<(p: ScanProgress) => void>()

  function cancel(id: string): void {
    jobs.get(id)?.controller.abort()
    jobs.delete(id)
  }

  async function runJob(source: Source, signal: AbortSignal): Promise<void> {
    if (signal.aborted) return
    let result: ScanResult
    try {
      result = await scanFolder(
        source.path,
        (done, total) => listeners.forEach((l) => l({ sourceId: source.id, label: source.label, done, total })),
        { cache, signal, sourceId: source.id, parser: deps.parser, persist: () => saveCache() }
      )
    } catch (e) {
      if (!signal.aborted) throw e
      result = { root: source.path, tracks: [], skipped: [] } // scartato sotto
    }
    if (!has(source.id)) {
      // Rimossa durante la scansione: via anche le voci lette nel frattempo.
      pruneCache(source.path)
      await saveCache()
      return
    }
    if (signal.aborted) return
    results.set(source.id, result)
    pruneCache(source.path, new Set(result.tracks.map((t) => t.path)))
    await Promise.all([
      files.writeJson(snapshotFile(source.id), () => ({
        version: FORMAT_VERSION, root: result.root, tracks: result.tracks, skipped: result.skipped, savedAt: Date.now()
      })),
      saveCache()
    ])
  }

  function enqueueScan(source: Source): Job {
    const controller = new AbortController()
    const done = chain.then(() => runJob(source, controller.signal))
    chain = done.catch(() => undefined)
    const job: Job = { controller, done }
    jobs.set(source.id, job)
    done.then(
      () => jobs.get(source.id) === job && jobs.delete(source.id),
      () => jobs.get(source.id) === job && jobs.delete(source.id)
    )
    return job
  }

  return {
    async state() {
      await ready
      return refresh()
    },

    async addSource(path) {
      await ready
      const apple = await deps.detectAppleMusic()
      const kind = apple && resolve(apple) === resolve(path) ? 'appleMusic' : 'folder'
      const next = addSourceToList(sources, path, kind)
      if (!Array.isArray(next)) return { error: next.error }
      sources = next
      await saveSettings()
      return refresh()
    },

    async removeSource(id) {
      await ready
      const source = sources.find((s) => s.id === id)
      if (!source) return refresh()
      cancel(id)
      sources = sources.filter((s) => s.id !== id)
      results.delete(id)
      pruneCache(source.path)
      await Promise.all([saveSettings(), files.remove(snapshotFile(id)), saveCache()])
      return refresh()
    },

    async setEnabled(id, enabled) {
      await ready
      if (!has(id)) return refresh()
      if (!enabled) cancel(id)
      sources = sources.map((s) => (s.id === id ? { ...s, enabled } : s))
      await saveSettings()
      return refresh()
    },

    async scan(onProgress) {
      await ready
      const checked = await Promise.all(sources.map(async (s) => ({ s, ok: s.enabled && (await isDir(s.path)) })))
      const targets = checked.filter((x) => x.ok).map((x) => x.s)
      const wanted = new Set(targets.map((s) => s.id))
      for (const id of [...jobs.keys()]) if (!wanted.has(id)) cancel(id)
      const mine = targets.map((s) => jobs.get(s.id) ?? enqueueScan(s))
      if (onProgress) listeners.add(onProgress)
      try {
        await Promise.all(mine.map((j) => j.done))
      } finally {
        if (onProgress) listeners.delete(onProgress)
      }
      return refresh()
    },

    async activeTrack(id) {
      await ready
      return active.get(id)
    }
  }
}
