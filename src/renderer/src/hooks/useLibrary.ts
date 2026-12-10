import { useCallback, useEffect, useRef, useState } from 'react'
import { bootLibrary } from '../lib/boot'
import type { ScanResult } from '@shared/types'

export function useLibrary() {
  const [appleMusicFolder, setAppleMusicFolder] = useState<string | null>(null)
  const [folder, setFolder] = useState<string | null>(null)
  const [scan, setScan] = useState<ScanResult | null>(null)
  const [scanning, setScanning] = useState(false)
  const [booting, setBooting] = useState(true)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  useEffect(() => window.api.onScanProgress((done, total) => setProgress({ done, total })), [])

  const runId = useRef(0)
  const run = useCallback(async (root: string) => {
    const id = ++runId.current
    setFolder(root)
    setScanning(true)
    setError(null)
    setProgress({ done: 0, total: 0 })
    try {
      const res = await window.api.scan(root)
      if (id === runId.current) setScan(res)
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      // Una scansione superata da una più recente viene rifiutata: non è un errore.
      if (!m.includes('Scansione annullata') && id === runId.current) setError(m)
    } finally {
      if (id === runId.current) setScanning(false)
    }
  }, [])

  // Cambio cartella: mostra subito lo snapshot della nuova root (se c'è), poi aggiorna.
  const open = useCallback(
    async (root: string) => {
      const cached = await window.api.getCachedLibrary(root).catch(() => null)
      setScan(cached)
      await run(root)
    },
    [run]
  )

  useEffect(() => {
    if (started.current) return
    started.current = true
    void window.api.getAppleMusicFolder().then(setAppleMusicFolder).catch(() => setAppleMusicFolder(null))
    void bootLibrary({
      getLastFolder: () => window.api.getLastFolder(),
      getCachedLibrary: (root) => window.api.getCachedLibrary(root),
      run,
      onSnapshot: (root, snap) => {
        setFolder(root)
        setScan(snap)
      },
      onBooted: () => setBooting(false),
      onError: setError
    })
  }, [run])

  const chooseFolder = useCallback(async () => {
    const picked = await window.api.pickFolder()
    if (picked) await open(picked)
  }, [open])

  const rescan = useCallback(async () => {
    if (folder) await run(folder)
  }, [folder, run])

  const useAppleMusic = useCallback(async () => {
    if (appleMusicFolder) await open(appleMusicFolder)
  }, [appleMusicFolder, open])

  const refreshing = scanning && scan !== null

  return { refreshing, appleMusicFolder, useAppleMusic, folder, scan, scanning, booting, progress, error, chooseFolder, rescan }
}
