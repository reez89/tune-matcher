import type { Messages } from '@shared/i18n'
import type { AddSourceError, ExportResult, Source } from '@shared/types'

/** Nome mostrato di una sorgente: la libreria Musica si chiama secondo la lingua, le cartelle hanno il loro nome. */
export const sourceLabel = (s: Pick<Source, 'kind' | 'label'>, t: Messages): string =>
  s.kind === 'appleMusic' ? t.appleMusicLibrary : s.label

export function addSourceErrorText(e: AddSourceError, t: Messages): string {
  const label = sourceLabel(e.source, t)
  return { duplicate: t.sourceDuplicate, inside: t.sourceInside, contains: t.sourceContains }[e.code](label)
}

export function exportErrorText(r: Pick<ExportResult, 'code' | 'detail'>, t: Messages): string {
  const text = { empty: t.exportEmpty, inactive: t.exportInactive, unsafeTarget: t.exportUnsafeTarget, failed: t.exportFailed }[r.code ?? 'failed']
  return r.detail ? `${text} (${r.detail})` : text
}
