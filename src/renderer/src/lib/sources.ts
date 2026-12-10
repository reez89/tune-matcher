import type { Source } from '@shared/types'

export type SourceIconKind = 'music' | 'disk' | 'folder'

export function sourceIconKind(s: Pick<Source, 'kind' | 'path'>): SourceIconKind {
  if (s.kind === 'appleMusic') return 'music'
  return s.path.startsWith('/Volumes/') ? 'disk' : 'folder'
}
