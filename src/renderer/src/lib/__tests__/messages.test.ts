import { describe, expect, it } from 'vitest'
import { MESSAGES } from '@shared/i18n'
import { addSourceErrorText, exportErrorText, sourceLabel } from '../messages'

const { en, de } = MESSAGES

describe('messages', () => {
  it('names Apple Music in the interface language, folders as they are', () => {
    expect(sourceLabel({ kind: 'appleMusic', label: 'Libreria Musica' }, en)).toBe('Music library')
    expect(sourceLabel({ kind: 'folder', label: 'Disk · Mix' }, de)).toBe('Disk · Mix')
  })
  it('explains why a folder cannot be added', () => {
    const source = { kind: 'appleMusic', label: 'Libreria Musica' } as const
    expect(addSourceErrorText({ code: 'inside', source }, en)).toBe('This folder is already included in “Music library”.')
    expect(addSourceErrorText({ code: 'contains', source }, en)).toContain('contains “Music library”')
  })
  it('export errors: translated text plus the technical detail', () => {
    expect(exportErrorText({ code: 'empty' }, en)).toBe('The playlist is empty')
    expect(exportErrorText({ code: 'failed', detail: 'EACCES' }, en)).toBe('The export failed (EACCES)')
    expect(exportErrorText({}, en)).toBe('The export failed')
  })
})
