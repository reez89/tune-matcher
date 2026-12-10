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

  const run = useCallback(async (root: string) => {
    setFolder(root)
    setScanning(true)
    setError(null)
    setProgress({ done: 0, total: 0 })
    try {
      setScan(await window.api.scan(root))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setScanning(false)
    }
  }, [])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void window.api.getAppleMusicFolder().then(setAppleMusicFolder).catch(() => setAppleMusicFolder(null))
    void bootLibrary({
      getLastFolder: () => window.api.getLastFolder(),
      run,
      onBooted: () => setBooting(false),
      onError: setError
    })
  }, [run])

  const chooseFolder = useCallback(async () => {
    const picked = await window.api.pickFolder()
    if (picked) await run(picked)
  }, [run])

  const rescan = useCallback(async () => {
    if (folder) await run(folder)
  }, [folder, run])

  const useAppleMusic = useCallback(async () => {
    if (appleMusicFolder) await run(appleMusicFolder)
  }, [appleMusicFolder, run])

  return { appleMusicFolder, useAppleMusic, folder, scan, scanning, booting, progress, error, chooseFolder, rescan }
}
