import { describe, expect, it, vi } from 'vitest'
import type { LibraryResult } from '@shared/types'
import { bootLibrary, type BootDeps, type SourceInfo } from '../boot'

const never = (): Promise<void> => new Promise(() => {})
const src: SourceInfo = { id: 's1', path: '/music', label: 'Musica', enabled: true, kind: 'folder', available: true }
const track = { id: 't', path: 't', title: 't', artist: '', bpm: 120, key: null, durationSec: null, genre: null, year: null, album: null, sourceId: 's1' }
const snap: LibraryResult = { tracks: [track], skipped: [], sources: [] }

const deps = (o: Partial<BootDeps> = {}): BootDeps => ({
  getSources: async () => [src],
  getCachedLibrary: async () => snap,
  run: never,
  onSources: vi.fn(),
  onSnapshot: vi.fn(),
  onBooted: vi.fn(),
  onError: vi.fn(),
  ...o
})

describe('bootLibrary', () => {
  it('shows snapshot then boots then runs, even if run never resolves', async () => {
    const order: string[] = []
    const d = deps({
      onSnapshot: () => { order.push('snapshot') },
      onBooted: () => { order.push('booted') },
      run: () => { order.push('run'); return never() }
    })
    await bootLibrary(d)
    expect(order).toEqual(['snapshot', 'booted', 'run'])
  })
  it('reports sources', async () => {
    const d = deps()
    await bootLibrary(d)
    expect(d.onSources).toHaveBeenCalledWith([src])
  })
  it('skips an empty snapshot', async () => {
    const d = deps({ getCachedLibrary: async () => ({ tracks: [], skipped: [], sources: [] }) })
    await bootLibrary(d)
    expect(d.onSnapshot).not.toHaveBeenCalled()
  })
  it('still runs when the cache lookup fails', async () => {
    const run = vi.fn(never)
    const d = deps({ getCachedLibrary: async () => { throw new Error('x') }, run })
    await bootLibrary(d)
    expect(run).toHaveBeenCalled()
    expect(d.onBooted).toHaveBeenCalled()
  })
  it('no sources → booted, no cache lookup, no run', async () => {
    const run = vi.fn(never)
    const getCachedLibrary = vi.fn(async () => snap)
    const d = deps({ getSources: async () => [], run, getCachedLibrary })
    await bootLibrary(d)
    expect(d.onBooted).toHaveBeenCalledTimes(1)
    expect(run).not.toHaveBeenCalled()
    expect(getCachedLibrary).not.toHaveBeenCalled()
  })
  it('only disabled sources → no run', async () => {
    const run = vi.fn(never)
    const d = deps({ getSources: async () => [{ ...src, enabled: false }], run })
    await bootLibrary(d)
    expect(run).not.toHaveBeenCalled()
  })
  it('publishes an empty snapshot for disabled sources', async () => {
    const empty: LibraryResult = { tracks: [], skipped: [], sources: [{ id: 's1', available: true, trackCount: 0, skippedCount: 0 }] }
    const run = vi.fn(never)
    const d = deps({ getSources: async () => [{ ...src, enabled: false }], getCachedLibrary: async () => empty, run })
    await bootLibrary(d)
    expect(d.onSnapshot).toHaveBeenCalledWith(empty)
    expect(run).not.toHaveBeenCalled()
  })
  it('publishes an empty library for disabled sources even if the cache lookup fails', async () => {
    const run = vi.fn(never)
    const d = deps({
      getSources: async () => [{ ...src, enabled: false }],
      getCachedLibrary: async () => { throw new Error('x') },
      run
    })
    await bootLibrary(d)
    expect(d.onSnapshot).toHaveBeenCalledWith({ tracks: [], skipped: [], sources: [] })
    expect(run).not.toHaveBeenCalled()
  })
  it('getSources error → onError + onBooted', async () => {
    const d = deps({ getSources: async () => { throw new Error('boom') } })
    await bootLibrary(d)
    expect(d.onError).toHaveBeenCalledWith(expect.stringContaining('boom'))
    expect(d.onBooted).toHaveBeenCalledTimes(1)
  })
})
