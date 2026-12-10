import { describe, expect, it, vi } from 'vitest'
import { bootLibrary } from '../boot'

const never = (): Promise<void> => new Promise(() => {})

describe('bootLibrary', () => {
  it('calls onBooted as soon as getLastFolder resolves, even if run never resolves', async () => {
    const run = vi.fn(never)
    const onBooted = vi.fn()
    await bootLibrary({ getLastFolder: async () => '/music', run, onBooted, onError: vi.fn() })
    expect(onBooted).toHaveBeenCalledTimes(1)
    expect(run).toHaveBeenCalledWith('/music')
  })
  it('does not run when there is no last folder', async () => {
    const run = vi.fn(never)
    const onBooted = vi.fn()
    await bootLibrary({ getLastFolder: async () => null, run, onBooted, onError: vi.fn() })
    expect(onBooted).toHaveBeenCalledTimes(1)
    expect(run).not.toHaveBeenCalled()
  })
  it('getLastFolder error → onError + onBooted', async () => {
    const onBooted = vi.fn()
    const onError = vi.fn()
    await bootLibrary({ getLastFolder: async () => { throw new Error('boom') }, run: never, onBooted, onError })
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('boom'))
    expect(onBooted).toHaveBeenCalledTimes(1)
  })
})
