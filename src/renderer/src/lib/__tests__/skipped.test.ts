import { describe, expect, it } from 'vitest'
import { groupSkipped } from '../skipped'

describe('groupSkipped', () => {
  it('groups by reason, largest first', () => {
    const g = groupSkipped([
      { path: 'a', reason: 'boh' },
      { path: 'b', reason: 'protetto da DRM (x)' },
      { path: 'c', reason: 'protetto da DRM (x)' }
    ])
    expect(g.map((x) => x.label)).toEqual(['2 protetti da DRM', '1 · boh'])
    expect(g[0].items.map((i) => i.path)).toEqual(['b', 'c'])
  })
  it('empty', () => expect(groupSkipped([])).toEqual([]))
})
