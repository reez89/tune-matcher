import { createHash } from 'crypto'
import { basename, resolve, sep } from 'path'
import type { AddSourceError, LibraryResult, ScanResult, Source } from '@shared/types'

export type SourceKind = Source['kind']

export const sourceIdFor = (path: string): string =>
  createHash('sha1').update(resolve(path)).digest('hex').slice(0, 12)

export function labelFor(path: string, kind: SourceKind): string {
  if (kind === 'appleMusic') return 'Libreria Musica' // l'interfaccia mostra il nome tradotto in base a `kind`
  const m = /^\/Volumes\/([^/]+)(?:\/(.+))?$/.exec(resolve(path))
  if (m) return m[2] ? `${m[1]} · ${basename(m[2])}` : m[1]
  return basename(resolve(path)) || path
}

const withSep = (p: string): string => (p.endsWith(sep) ? p : p + sep)
const isInside = (parent: string, child: string): boolean => withSep(child).startsWith(withSep(parent))

/** Aggiunge una sorgente. Rifiuta duplicati e sorgenti annidate (dentro un'altra o che ne contengono una). */
export function addSourceToList(list: Source[], path: string, kind: SourceKind): Source[] | { error: AddSourceError } {
  const p = resolve(path)
  for (const s of list) {
    const e = resolve(s.path)
    const source = { kind: s.kind, label: s.label }
    if (e === p) return { error: { code: 'duplicate', source } }
    if (isInside(e, p)) return { error: { code: 'inside', source } }
    if (isInside(p, e)) return { error: { code: 'contains', source } }
  }
  return [...list, { id: sourceIdFor(p), path: p, label: labelFor(p, kind), enabled: true, kind }]
}

/** Costruisce l'elenco sorgenti dalle impostazioni vecchie (lastFolder) + cartella Apple Music rilevata. */
export function migrateSources(
  settings: { lastFolder?: string; sources?: Source[] },
  appleMusicPath: string | null
): Source[] {
  if (Array.isArray(settings.sources)) return settings.sources
  let list: Source[] = []
  const add = (path: string): void => {
    const kind: SourceKind = appleMusicPath && resolve(path) === resolve(appleMusicPath) ? 'appleMusic' : 'folder'
    const r = addSourceToList(list, path, kind)
    if (Array.isArray(r)) list = r
  }
  if (settings.lastFolder) add(settings.lastFolder)
  if (appleMusicPath) add(appleMusicPath)
  return list
}

/** Unione delle sorgenti: solo quelle abilitate e disponibili contribuiscono ai brani; tutte compaiono in `sources`. */
export function mergeLibrary(
  results: { source: Source; available: boolean; result: ScanResult | null }[]
): LibraryResult {
  const out: LibraryResult = { tracks: [], skipped: [], sources: [] }
  for (const { source, available, result } of results) {
    out.sources.push({
      id: source.id,
      available,
      trackCount: result?.tracks.length ?? 0,
      skippedCount: result?.skipped.length ?? 0
    })
    if (!source.enabled || !available || !result) continue
    out.tracks.push(...result.tracks)
    out.skipped.push(...result.skipped)
  }
  return out
}
