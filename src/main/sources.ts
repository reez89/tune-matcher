import { createHash } from 'crypto'
import { basename, resolve, sep } from 'path'
import type { Source } from '@shared/types'

export type SourceKind = Source['kind']

export const sourceIdFor = (path: string): string =>
  createHash('sha1').update(resolve(path)).digest('hex').slice(0, 12)

export function labelFor(path: string, kind: SourceKind): string {
  if (kind === 'appleMusic') return 'Libreria Musica'
  const m = /^\/Volumes\/([^/]+)(?:\/(.+))?$/.exec(resolve(path))
  if (m) return m[2] ? `${m[1]} · ${basename(m[2])}` : m[1]
  return basename(resolve(path)) || path
}

const withSep = (p: string): string => (p.endsWith(sep) ? p : p + sep)
const isInside = (parent: string, child: string): boolean => withSep(child).startsWith(withSep(parent))

/** Aggiunge una sorgente. Rifiuta duplicati e sorgenti annidate (dentro un'altra o che ne contengono una). */
export function addSourceToList(list: Source[], path: string, kind: SourceKind): Source[] | { error: string } {
  const p = resolve(path)
  for (const s of list) {
    const e = resolve(s.path)
    if (e === p) return { error: `La cartella è già nella libreria (“${s.label}”).` }
    if (isInside(e, p)) return { error: `La cartella è già inclusa in “${s.label}”.` }
    if (isInside(p, e)) return { error: `La cartella contiene “${s.label}”, già presente nella libreria: rimuovila prima.` }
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
