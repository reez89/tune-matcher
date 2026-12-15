import { contextBridge, ipcRenderer } from 'electron'
import type { Lang } from '../shared/i18n'
import type { AddSourceError, ExportResult, LibraryResult, ScanProgress, Source } from '../shared/types'

// Canali duplicati da src/main/ipc.ts (il preload sandboxed non può importare moduli locali a runtime).
const api = {
  getSources: (): Promise<(Source & { available: boolean })[]> => ipcRenderer.invoke('tm:get-sources'),
  addSource: (lang: Lang): Promise<{ source?: Source; error?: AddSourceError }> => ipcRenderer.invoke('tm:add-source', lang),
  removeSource: (id: string): Promise<void> => ipcRenderer.invoke('tm:remove-source', id),
  setSourceEnabled: (id: string, enabled: boolean): Promise<void> => ipcRenderer.invoke('tm:set-source-enabled', id, enabled),
  getCachedLibrary: (): Promise<LibraryResult> => ipcRenderer.invoke('tm:get-cached-library'),
  scanAll: (): Promise<LibraryResult> => ipcRenderer.invoke('tm:scan-all'),
  onScanProgress: (cb: (p: ScanProgress) => void): (() => void) => {
    const listener = (_e: Electron.IpcRendererEvent, p: ScanProgress): void => cb(p)
    ipcRenderer.on('tm:scan-progress', listener)
    return () => ipcRenderer.removeListener('tm:scan-progress', listener)
  },
  getAppleMusicFolder: (): Promise<string | null> => ipcRenderer.invoke('tm:get-apple-music-folder'),
  exportPlaylist: (name: string, trackIds: string[], overwrite: boolean): Promise<ExportResult> =>
    ipcRenderer.invoke('tm:export-playlist', name, trackIds, overwrite),
  isSeratoRunning: (): Promise<boolean> => ipcRenderer.invoke('tm:is-serato-running')
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
