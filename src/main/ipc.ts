import { app, dialog, ipcMain, BrowserWindow } from 'electron'
import type { ExportResult, ScanResult, Track } from '@shared/types'
import { scanFolder } from './scanner'
import { loadCache, saveCache, loadSettings, saveSettings } from './store'
import { homedir } from 'os'
import { detectAppleMusicFolder } from './appleMusic'
import { exportPlaylist, isSeratoRunning } from './serato'
import { assertRootDir, assertString, assertStringArray, isTrustedUrl, type TrustedOrigins } from './validate'

export const CHANNELS = {
  pickFolder: 'tm:pick-folder',
  getLastFolder: 'tm:get-last-folder',
  scan: 'tm:scan',
  scanProgress: 'tm:scan-progress',
  exportPlaylist: 'tm:export-playlist',
  isSeratoRunning: 'tm:is-serato-running',
  getAppleMusicFolder: 'tm:get-apple-music-folder'
} as const

// Ultima scansione, condivisa con il protocollo tm-audio e con l'export.
let lastScan: ScanResult | null = null
export const getLastScan = (): ScanResult | null => lastScan

/** Cartelle che l'utente ha scelto (dialog) o che erano l'ultima cartella salvata: le sole scansionabili. */
export function registerIpc(trusted: TrustedOrigins): void {
  const approvedRoots = new Set<string>()
  const guard =
    <A extends unknown[], R>(fn: (event: Electron.IpcMainInvokeEvent, ...args: A) => R) =>
    (event: Electron.IpcMainInvokeEvent, ...args: A): R => {
      const frame = event.senderFrame
      if (!frame || frame !== event.sender.mainFrame || !isTrustedUrl(frame.url, trusted)) {
        throw new Error('Mittente IPC non autorizzato')
      }
      return fn(event, ...args)
    }
  const userData = app.getPath('userData')

  ipcMain.handle(CHANNELS.pickFolder, guard(async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const opts = { properties: ['openDirectory' as const], title: 'Scegli la cartella della tua musica' }
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    if (res.canceled || res.filePaths.length === 0) return null
    approvedRoots.add(res.filePaths[0])
    return res.filePaths[0]
  }))

  const approvedAppleMusic = async (): Promise<string | null> => {
    const folder = await detectAppleMusicFolder(homedir())
    if (folder) approvedRoots.add(folder)
    return folder
  }

  // Cartella predefinita: l'ultima usata; se manca (o non esiste più), la libreria dell'app Musica.
  ipcMain.handle(CHANNELS.getLastFolder, guard(async () => {
    const { lastFolder } = await loadSettings(userData)
    if (lastFolder) {
      try {
        const root = await assertRootDir(lastFolder)
        approvedRoots.add(root)
        return root
      } catch {
        /* ripiega sulla libreria di Musica */
      }
    }
    return approvedAppleMusic()
  }))

  ipcMain.handle(CHANNELS.getAppleMusicFolder, guard(() => approvedAppleMusic()))

  ipcMain.handle(CHANNELS.scan, guard(async (event, rootArg: unknown) => {
    const root = await assertRootDir(rootArg)
    if (!approvedRoots.has(root)) throw new Error('Cartella non selezionata dall’utente')
    const cache = await loadCache(userData)
    const sender = event.sender
    const result = await scanFolder(
      root,
      (done, total) => {
        if (!sender.isDestroyed()) sender.send(CHANNELS.scanProgress, done, total)
      },
      { cache }
    )
    lastScan = result
    await saveCache(userData, cache)
    await saveSettings(userData, { ...(await loadSettings(userData)), lastFolder: root })
    return result
  }))

  ipcMain.handle(
    CHANNELS.exportPlaylist,
    guard(async (_e, name: unknown, trackIds: unknown, overwrite: unknown): Promise<ExportResult> => {
      try {
        const playlistName = assertString(name, 'Nome')
        const ids = assertStringArray(trackIds)
        if (typeof overwrite !== 'boolean') throw new Error('Parametro overwrite non valido')
        const byId = new Map(lastScan?.tracks.map((t) => [t.id, t]))
        const tracks = ids.map((id) => byId.get(id))
        if (!lastScan || tracks.some((t) => !t)) {
          return { status: 'error', crates: [], message: 'Brani non presenti nell’ultima scansione' }
        }
        return await exportPlaylist(playlistName, tracks as Track[], overwrite)
      } catch (e) {
        return { status: 'error', crates: [], message: (e as Error).message }
      }
    })
  )

  ipcMain.handle(CHANNELS.isSeratoRunning, guard(() => isSeratoRunning()))
}
