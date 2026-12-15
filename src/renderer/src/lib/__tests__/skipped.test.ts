import { describe, expect, it } from 'vitest'
import { MESSAGES } from '@shared/i18n'
import { groupSkipped } from '../skipped'

const { en, it: italian } = MESSAGES

describe('groupSkipped', () => {
  it('groups by reason, largest first', () => {
    const g = groupSkipped(
      [
        { path: 'a', reason: 'boh' },
        { path: 'b', reason: 'drm' },
        { path: 'c', reason: 'drm' }
      ],
      italian
    )
    expect(g.map((x) => x.label)).toEqual(['2 protetti da DRM', '1 · boh'])
    expect(g[0].items.map((i) => i.path)).toEqual(['b', 'c'])
  })
  it('recognises the Italian reasons saved by older versions', () => {
    const g = groupSkipped(
      [
        { path: 'a', reason: 'protetto da DRM (acquisto iTunes pre-2009): non utilizzabile in Serato' },
        { path: 'b', reason: 'drm' },
        { path: 'c', reason: 'formato audio non riconosciuto' }
      ],
      en
    )
    expect(g.map((x) => x.label)).toEqual(['2 DRM-protected', '1 · audio format not recognised'])
  })
  it('empty', () => expect(groupSkipped([], en)).toEqual([]))
})
