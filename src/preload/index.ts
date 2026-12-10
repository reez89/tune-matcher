import { contextBridge, ipcRenderer } from 'electron'
import type { ExportResult, ScanResult } from '../shared/types'

// Canali duplicati da src/main/ipc.ts (il preload sandboxed non può importare moduli locali a runtime).
const api = {
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke('tm:pick-folder'),
  getAppleMusicFolder: (): Promise<string | null> => ipcRenderer.invoke('tm:get-apple-music-folder'),
  getLastFolder: (): Promise<string | null> => ipcRenderer.invoke('tm:get-last-folder'),
  getCachedLibrary: (root: string): Promise<ScanResult | null> => ipcRenderer.invoke('tm:get-cached-library', root),
  scan: (root: string): Promise<ScanResult> => ipcRenderer.invoke('tm:scan', root),
  onScanProgress: (cb: (done: number, total: number) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, done: number, total: number): void => cb(done, total)
    ipcRenderer.on('tm:scan-progress', listener)
    return () => ipcRenderer.removeListener('tm:scan-progress', listener)
  },
  exportPlaylist: (name: string, trackIds: string[], overwrite: boolean): Promise<ExportResult> =>
    ipcRenderer.invoke('tm:export-playlist', name, trackIds, overwrite),
  isSeratoRunning: (): Promise<boolean> => ipcRenderer.invoke('tm:is-serato-running')
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
