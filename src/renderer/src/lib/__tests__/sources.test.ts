import { describe, expect, it } from 'vitest'
import { sourceIconKind } from '../sources'

describe('sourceIconKind', () => {
  it('picks the icon', () => {
    expect(sourceIconKind({ kind: 'appleMusic', path: '/Users/x/Music' })).toBe('music')
    expect(sourceIconKind({ kind: 'folder', path: '/Volumes/DJ/Music' })).toBe('disk')
    expect(sourceIconKind({ kind: 'folder', path: '/Users/x/Music/DJ' })).toBe('folder')
  })
})
