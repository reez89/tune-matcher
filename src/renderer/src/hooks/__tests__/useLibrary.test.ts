import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLibrary } from '../useLibrary'

const state = vi.hoisted(() => ({ setters: [] as ReturnType<typeof vi.fn>[] }))

vi.mock('react', () => ({
  useState: (initial: unknown) => {
    const setter = vi.fn()
    state.setters.push(setter)
    return [initial, setter]
  },
  useCallback: (callback: unknown) => callback,
  useEffect: () => {},
  useRef: (initial: unknown) => ({ current: initial })
}))
vi.mock('../useLang', () => ({ useLang: () => ({ lang: 'en' }) }))

describe('useLibrary addSource', () => {
  const addSource = vi.fn()
  const getSources = vi.fn()
  const getCachedLibrary = vi.fn()

  beforeEach(() => {
    state.setters = []
    vi.resetAllMocks()
    vi.stubGlobal('window', { api: { addSource, getSources, getCachedLibrary } })
  })

  it('reports rejected requests and clears the previous error on retry', async () => {
    addSource.mockRejectedValueOnce(new Error('EACCES')).mockResolvedValueOnce({})
    const library = useLibrary()
    const setError = state.setters[5]

    await expect(library.addSource()).resolves.toBeNull()
    expect(setError).toHaveBeenNthCalledWith(1, null)
    expect(setError).toHaveBeenNthCalledWith(2, 'EACCES')
    await expect(library.addSource()).resolves.toBeNull()
    expect(setError).toHaveBeenNthCalledWith(3, null)
    expect(addSource).toHaveBeenCalledWith('en')
  })

  it('returns structured conflicts without treating them as exceptions', async () => {
    const conflict = { code: 'duplicate', source: { kind: 'folder', label: 'Music' } }
    addSource.mockResolvedValue({ error: conflict })
    const library = useLibrary()

    await expect(library.addSource()).resolves.toEqual(conflict)
    expect(state.setters[5]).toHaveBeenCalledTimes(1)
    expect(getSources).not.toHaveBeenCalled()
  })

  it('reports a non-Error rejection during the refresh', async () => {
    addSource.mockResolvedValue({ source: { id: 's1' } })
    getSources.mockRejectedValue('refresh failed')
    const library = useLibrary()

    await expect(library.addSource()).resolves.toBeNull()
    expect(state.setters[5]).toHaveBeenLastCalledWith('refresh failed')
  })
})
