import { app, dialog, ipcMain, BrowserWindow } from 'electron'
import { execFile } from 'child_process'
import type { ExportResult, ScanResult } from '@shared/types'
import { scanFolder } from './scanner'
import { loadCache, saveCache, loadSettings, saveSettings } from './store'
import { assertRootDir, assertString, assertStringArray } from './validate'

export const CHANNELS = {
  pickFolder: 'tm:pick-folder',
  getLastFolder: 'tm:get-last-folder',
  scan: 'tm:scan',
  scanProgress: 'tm:scan-progress',
  exportPlaylist: 'tm:export-playlist',
  isSeratoRunning: 'tm:is-serato-running'
} as const

function seratoRunning(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('pgrep', ['-if', 'Serato DJ'], (err) => resolve(!err))
  })
}

export function registerIpc(): void {
  const userData = app.getPath('userData')
  // Ultima scansione in memoria: gli id dell'export devono appartenerle.
  let lastScan: ScanResult | null = null

  ipcMain.handle(CHANNELS.pickFolder, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const opts = { properties: ['openDirectory' as const], title: 'Scegli la cartella della tua musica' }
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0]
  })

  ipcMain.handle(CHANNELS.getLastFolder, async () => {
    const { lastFolder } = await loadSettings(userData)
    if (!lastFolder) return null
    try {
      return await assertRootDir(lastFolder)
    } catch {
      return null
    }
  })

  ipcMain.handle(CHANNELS.scan, async (event, rootArg: unknown) => {
    const root = await assertRootDir(rootArg)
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
  })

  ipcMain.handle(
    CHANNELS.exportPlaylist,
    async (_e, name: unknown, trackIds: unknown, overwrite: unknown): Promise<ExportResult> => {
      try {
        assertString(name, 'Nome')
        const ids = assertStringArray(trackIds)
        if (typeof overwrite !== 'boolean') throw new Error('Parametro overwrite non valido')
        const known = new Set(lastScan?.tracks.map((t) => t.id))
        if (!lastScan || ids.some((id) => !known.has(id))) {
          return { status: 'error', crates: [], message: 'Brani non presenti nell’ultima scansione' }
        }
        return { status: 'error', crates: [], message: 'non implementato' } // Task 4
      } catch (e) {
        return { status: 'error', crates: [], message: (e as Error).message }
      }
    }
  )

  ipcMain.handle(CHANNELS.isSeratoRunning, () => seratoRunning())
}
