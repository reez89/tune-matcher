import type { Source } from '@shared/types'

export type SourceIconKind = 'music' | 'disk' | 'folder'

export function sourceIconKind(s: Pick<Source, 'kind' | 'path'>): SourceIconKind {
  if (s.kind === 'appleMusic') return 'music'
  return s.path.startsWith('/Volumes/') ? 'disk' : 'folder'
}

/** Colore stabile per sorgente, derivato dall'id. */
export function sourceColor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return `hsl(${h % 360} 65% 60%)`
}
