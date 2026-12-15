import { useCallback, useEffect, useRef, useState } from 'react'
import type { AddSourceError, LibraryResult } from '@shared/types'
import { bootLibrary, type SourceInfo } from '../lib/boot'
import { useLang } from './useLang'

export function useLibrary() {
  const { lang } = useLang()
  const [sources, setSources] = useState<SourceInfo[]>([])
  const [scan, setScan] = useState<LibraryResult | null>(null)
  const [scanning, setScanning] = useState(false)
  const [booting, setBooting] = useState(true)
  const [progress, setProgress] = useState<{ done: number; total: number; sourceId?: string }>({ done: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)
  const runId = useRef(0)

  useEffect(() => window.api.onScanProgress((p) => setProgress({ done: p.done, total: p.total, sourceId: p.sourceId })), [])

  const run = useCallback(async () => {
    const id = ++runId.current
    setScanning(true)
    setError(null)
    setProgress({ done: 0, total: 0 })
    try {
      const res = await window.api.scanAll()
      if (id === runId.current) setScan(res)
    } catch (e) {
      if (id === runId.current) setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (id === runId.current) {
        setScanning(false)
        window.api.getSources().then(setSources).catch(() => {})
      }
    }
  }, [])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void bootLibrary({
      getSources: () => window.api.getSources(),
      getCachedLibrary: () => window.api.getCachedLibrary(),
      run,
      onSources: setSources,
      onSnapshot: setScan,
      onBooted: () => setBooting(false),
      onError: setError
    })
  }, [run])

  /** Dopo una modifica alle sorgenti: aggiorna subito dalla cache, poi scansiona. */
  const afterChange = useCallback(async () => {
    setSources(await window.api.getSources())
    setScan(await window.api.getCachedLibrary())
    await run()
  }, [run])

  const addSource = useCallback(async (): Promise<AddSourceError | null> => {
    setError(null)
    try {
      const r = await window.api.addSource(lang)
      if (r.error) return r.error
      if (r.source) await afterChange()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
    return null
  }, [afterChange, lang])

  const removeSource = useCallback(async (id: string) => {
    await window.api.removeSource(id)
    await afterChange()
  }, [afterChange])

  const setSourceEnabled = useCallback(async (id: string, enabled: boolean) => {
    await window.api.setSourceEnabled(id, enabled)
    await afterChange()
  }, [afterChange])

  const rescan = useCallback(() => run(), [run])

  const needsOnboarding =
    sources.length === 0 || sources.every((s) => !s.enabled && s.kind === 'appleMusic')
  const appleMusic = sources.find((s) => s.kind === 'appleMusic') ?? null
  const useAppleMusic = useCallback(async () => {
    if (appleMusic) await setSourceEnabled(appleMusic.id, true)
  }, [appleMusic, setSourceEnabled])
  const refreshing = scanning && scan !== null

  return {
    sources, scan, scanning, refreshing, booting, progress, error, needsOnboarding,
    appleMusic, useAppleMusic, addSource, removeSource, setSourceEnabled, rescan
  }
}
