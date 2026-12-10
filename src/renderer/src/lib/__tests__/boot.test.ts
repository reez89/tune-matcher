import { describe, expect, it, vi } from 'vitest'
import type { ScanResult } from '@shared/types'
import { bootLibrary, type BootDeps } from '../boot'

const never = (): Promise<void> => new Promise(() => {})
const snap: ScanResult = { root: '/music', tracks: [], skipped: [] }

const deps = (o: Partial<BootDeps> = {}): BootDeps => ({
  getLastFolder: async () => '/music',
  getCachedLibrary: async () => null,
  run: never,
  onSnapshot: vi.fn(),
  onBooted: vi.fn(),
  onError: vi.fn(),
  ...o
})

describe('bootLibrary', () => {
  it('calls onBooted as soon as getLastFolder resolves, even if run never resolves', async () => {
    const run = vi.fn(never)
    const d = deps({ run })
    await bootLibrary(d)
    expect(d.onBooted).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledWith('/music')
  })
  it('uses the cached snapshot before run finishes (run never resolves)', async () => {
    const order: string[] = []
    const d = deps({
      getCachedLibrary: async () => snap,
      onSnapshot: () => { order.push('snapshot') },
      onBooted: () => { order.push('booted') },
      run: () => { order.push('run'); return never() }
    })
    await bootLibrary(d)
    expect(order).toEqual(['snapshot', 'booted', 'run'])
    expect(d.onSnapshot).toBeDefined()
  })
  it('passes the snapshot and root to onSnapshot', async () => {
    const d = deps({ getCachedLibrary: async () => snap })
    await bootLibrary(d)
    expect(d.onSnapshot).toHaveBeenCalledWith('/music', snap)
  })
  it('still runs when the cache lookup fails', async () => {
    const run = vi.fn(never)
    const d = deps({ getCachedLibrary: async () => { throw new Error('x') }, run })
    await bootLibrary(d)
    expect(d.onSnapshot).not.toHaveBeenCalled()
    expect(run).toHaveBeenCalled()
  })
  it('does not run or look up cache when there is no last folder', async () => {
    const run = vi.fn(never)
    const getCachedLibrary = vi.fn(async () => snap)
    const d = deps({ getLastFolder: async () => null, run, getCachedLibrary })
    await bootLibrary(d)
    expect(d.onBooted).toHaveBeenCalledTimes(1)
    expect(run).not.toHaveBeenCalled()
    expect(getCachedLibrary).not.toHaveBeenCalled()
  })
  it('getLastFolder error → onError + onBooted', async () => {
    const d = deps({ getLastFolder: async () => { throw new Error('boom') } })
    await bootLibrary(d)
    expect(d.onError).toHaveBeenCalledWith(expect.stringContaining('boom'))
    expect(d.onBooted).toHaveBeenCalledTimes(1)
  })
})
