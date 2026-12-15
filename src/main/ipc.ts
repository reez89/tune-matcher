import { dialog, ipcMain, BrowserWindow } from 'electron'
import { homedir } from 'os'
import { resolve } from 'path'
import { isLang, MESSAGES } from '@shared/i18n'
import type { AddSourceError, ExportResult, Source, Track } from '@shared/types'
import type { Library } from './library'
import { detectAppleMusicFolder } from './appleMusic'
import { exportPlaylist, isSeratoRunning } from './serato'
import { assertString, assertStringArray, isTrustedUrl, type TrustedOrigins } from './validate'

export const CHANNELS = {
  getSources: 'tm:get-sources',
  addSource: 'tm:add-source',
  removeSource: 'tm:remove-source',
  setSourceEnabled: 'tm:set-source-enabled',
  getCachedLibrary: 'tm:get-cached-library',
  scanAll: 'tm:scan-all',
  scanProgress: 'tm:scan-progress',
  getAppleMusicFolder: 'tm:get-apple-music-folder',
  exportPlaylist: 'tm:export-playlist',
  isSeratoRunning: 'tm:is-serato-running'
} as const

/** Adapter IPC: valida gli input del renderer, apre i dialoghi e inoltra alla Libreria. */
export function registerIpc(trusted: TrustedOrigins, library: Library): void {
  const guard =
    <A extends unknown[], R>(fn: (event: Electron.IpcMainInvokeEvent, ...args: A) => R) =>
    (event: Electron.IpcMainInvokeEvent, ...args: A): R => {
      const frame = event.senderFrame
      if (!frame || frame !== event.sender.mainFrame || !isTrustedUrl(frame.url, trusted)) {
        throw new Error('Mittente IPC non autorizzato')
      }
      return fn(event, ...args)
    }

  ipcMain.handle(CHANNELS.getAppleMusicFolder, guard(() => detectAppleMusicFolder(homedir())))

  ipcMain.handle(CHANNELS.getSources, guard(async () => (await library.state()).sources))

  ipcMain.handle(CHANNELS.addSource, guard(async (event, lang: unknown): Promise<{ source?: Source; error?: AddSourceError }> => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const opts = { properties: ['openDirectory' as const], title: MESSAGES[isLang(lang) ? lang : 'en'].addFolderTitle }
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    if (res.canceled || res.filePaths.length === 0) return {}
    const r = await library.addSource(res.filePaths[0])
    if ('error' in r) return { error: r.error }
    const path = resolve(res.filePaths[0])
    const found = r.sources.find((s) => s.path === path)
    if (!found) return {}
    const { available: _available, ...source } = found
    return { source }
  }))

  ipcMain.handle(CHANNELS.removeSource, guard(async (_e, id: unknown) => {
    await library.removeSource(assertString(id, 'Id sorgente'))
  }))

  ipcMain.handle(CHANNELS.setSourceEnabled, guard(async (_e, id: unknown, enabled: unknown) => {
    const sid = assertString(id, 'Id sorgente')
    if (typeof enabled !== 'boolean') throw new Error('Parametro enabled non valido')
    await library.setEnabled(sid, enabled)
  }))

  ipcMain.handle(CHANNELS.getCachedLibrary, guard(async () => (await library.state()).library))

  ipcMain.handle(CHANNELS.scanAll, guard(async (event) => {
    const sender = event.sender
    const s = await library.scan((p) => {
      if (!sender.isDestroyed()) sender.send(CHANNELS.scanProgress, p)
    })
    return s.library
  }))

  ipcMain.handle(
    CHANNELS.exportPlaylist,
    guard(async (_e, name: unknown, trackIds: unknown, overwrite: unknown): Promise<ExportResult> => {
      try {
        const playlistName = assertString(name, 'Nome')
        const ids = assertStringArray(trackIds)
        if (typeof overwrite !== 'boolean') throw new Error('Parametro overwrite non valido')
        const tracks = await Promise.all(ids.map((id) => library.activeTrack(id)))
        if (tracks.some((t) => !t)) {
          return { status: 'error', crates: [], code: 'inactive' }
        }
        return await exportPlaylist(playlistName, tracks as Track[], overwrite)
      } catch (e) {
        return { status: 'error', crates: [], code: 'failed', detail: (e as Error).message }
      }
    })
  )

  ipcMain.handle(CHANNELS.isSeratoRunning, guard(() => isSeratoRunning()))
}
