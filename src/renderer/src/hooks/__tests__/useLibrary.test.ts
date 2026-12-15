import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ setters: [] as ReturnType<typeof vi.fn>[] }))

vi.mock('react', () => ({
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
  useRef: (value: unknown) => ({ current: value }),
  useState: (value: unknown) => {
    const setter = vi.fn()
    state.setters.push(setter)
    return [value, setter]
  }
}))
vi.mock('../useLang', () => ({ useLang: () => ({ lang: 'en' }) }))

import { useLibrary } from '../useLibrary'

describe('useLibrary addSource', () => {
  beforeEach(() => {
    state.setters = []
  })

  it('reports rejected folder requests and clears the error on retry', async () => {
    const addSource = vi.fn().mockRejectedValueOnce(new Error('EACCES')).mockResolvedValueOnce({})
    vi.stubGlobal('window', { api: { addSource } })
    const lib = useLibrary()
    const setError = state.setters[5]

    await expect(lib.addSource()).resolves.toBeNull()
    expect(setError).toHaveBeenLastCalledWith('EACCES')
    await expect(lib.addSource()).resolves.toBeNull()
    expect(setError).toHaveBeenLastCalledWith(null)
    expect(addSource).toHaveBeenCalledWith('en')
    vi.unstubAllGlobals()
  })

  it('returns structured conflicts without replacing them with a library error', async () => {
    const error = { code: 'duplicate', source: { kind: 'folder', label: 'Music' } }
    vi.stubGlobal('window', { api: { addSource: vi.fn().mockResolvedValue({ error }) } })
    const lib = useLibrary()

    await expect(lib.addSource()).resolves.toEqual(error)
    expect(state.setters[5]).toHaveBeenCalledTimes(1)
    expect(state.setters[5]).toHaveBeenCalledWith(null)
    vi.unstubAllGlobals()
  })

  it('reports failures while refreshing after an added source', async () => {
    vi.stubGlobal('window', {
      api: {
        addSource: vi.fn().mockResolvedValue({ source: { id: 's1' } }),
        getSources: vi.fn().mockRejectedValue('refresh failed')
      }
    })
    const lib = useLibrary()

    await expect(lib.addSource()).resolves.toBeNull()
    expect(state.setters[5]).toHaveBeenLastCalledWith('refresh failed')
    vi.unstubAllGlobals()
  })
})
