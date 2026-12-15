import { describe, expect, it } from 'vitest'
import { isLang, LANG_NAMES, LANGS, MESSAGES, pickLang } from '../i18n'

describe('pickLang', () => {
  it('prefers the saved choice', () => expect(pickLang('de', ['it-IT'])).toBe('de'))
  it('otherwise uses the first supported system language', () => {
    expect(pickLang(null, ['fr-FR', 'es-MX', 'it'])).toBe('es')
    expect(pickLang('xx', ['IT_it'])).toBe('it')
  })
  it('falls back to English', () => {
    expect(pickLang(null, ['fr', 'ja-JP'])).toBe('en')
    expect(pickLang(undefined, [])).toBe('en')
  })
  it('does not accept inherited object keys as languages', () => expect(isLang('toString')).toBe(false))
})

describe('catalogs', () => {
  it('every language has a name and the same entries as English, none empty', () => {
    const keys = Object.keys(MESSAGES.en).sort()
    for (const l of LANGS) {
      expect(LANG_NAMES[l]).toBeTruthy()
      expect(Object.keys(MESSAGES[l]).sort()).toEqual(keys)
      for (const v of Object.values(MESSAGES[l])) if (typeof v === 'string') expect(v.trim()).not.toBe('')
    }
  })
  it('messages handle the singular and keep their values', () => {
    for (const l of LANGS) {
      const t = MESSAGES[l]
      expect(t.trackCount(1)).not.toBe(t.trackCount(2).replace('2', '1'))
      expect(t.exportMissing(2, 3)).toMatch(/2.*3.*5/)
      expect(t.sourceInside('DJ')).toContain('DJ')
      expect(t.noMatchForQuery('abc', true)).toContain('abc')
      expect(t.noMatchForQuery('abc', true)).not.toBe(t.noMatchForQuery('abc', false))
    }
  })
})
