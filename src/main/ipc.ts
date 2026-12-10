import { app, dialog, ipcMain, BrowserWindow } from 'electron'
import { promises as fs } from 'fs'
import { homedir } from 'os'
import { resolve } from 'path'
import type { ExportResult, LibraryResult, ScanResult, Source, Track } from '@shared/types'
import { scanFolder } from './scanner'
import {
  saveCache, getSharedCache, loadSources, saveSources,
  saveSourceSnapshot, loadSourceSnapshot, removeSourceSnapshot
} from './store'
import { addSourceToList, mergeLibrary } from './sources'
import { detectAppleMusicFolder } from './appleMusic'
import { exportPlaylist, isSeratoRunning } from './serato'
import { filterToRoot, assertString, assertStringArray, isTrustedUrl, type TrustedOrigins } from './validate'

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

// Brani delle sorgenti attive (abilitate e disponibili): unica base per export e protocollo tm-audio.
let activeById = new Map<string, Track>()
export const getActiveTrackPath = (id: string): string | undefined => activeById.get(id)?.path

const isDir = (p: string): Promise<boolean> => fs.stat(p).then((s) => s.isDirectory(), () => false)

export function registerIpc(trusted: TrustedOrigins): void {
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

  // Allow-list = le sorgenti salvate.
  let sources: Source[] | null = null
  const getList = async (): Promise<Source[]> =>
    (sources ??= await loadSources(userData, await detectAppleMusicFolder(homedir())))
  const setList = async (list: Source[]): Promise<void> => {
    sources = list
    await saveSources(userData, list)
  }

  const live = new Map<string, ScanResult>() // risultato (snapshot o scansione) per sorgente

  async function compose(): Promise<LibraryResult> {
    const list = await getList()
    const results = await Promise.all(
      list.map(async (source) => {
        const available = await isDir(source.path)
        let result: ScanResult | null = null
        if (available) {
          result = live.get(source.id) ?? null
          if (!result) {
            const snap = await loadSourceSnapshot(userData, source.id)
            if (snap && snap.root === source.path) {
              result = { ...filterToRoot(snap, source.path), root: source.path }
              live.set(source.id, result)
            }
          }
        }
        return { source, available, result }
      })
    )
    const lib = mergeLibrary(results)
    activeById = new Map(lib.tracks.map((t) => [t.id, t]))
    return lib
  }

  ipcMain.handle(CHANNELS.getAppleMusicFolder, guard(() => detectAppleMusicFolder(homedir())))

  ipcMain.handle(CHANNELS.getSources, guard(async () => {
    const list = await getList()
    return Promise.all(list.map(async (s) => ({ ...s, available: await isDir(s.path) })))
  }))

  ipcMain.handle(CHANNELS.addSource, guard(async (event): Promise<{ source?: Source; error?: string }> => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const opts = { properties: ['openDirectory' as const], title: 'Aggiungi una cartella di musica' }
    const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
    if (res.canceled || res.filePaths.length === 0) return {}
    const path = res.filePaths[0]
    const apple = await detectAppleMusicFolder(homedir())
    const kind = apple && resolve(apple) === resolve(path) ? 'appleMusic' : 'folder'
    const list = await getList()
    const next = addSourceToList(list, path, kind)
    if (!Array.isArray(next)) return { error: next.error }
    await setList(next)
    return { source: next[next.length - 1] }
  }))

  ipcMain.handle(CHANNELS.removeSource, guard(async (_e, id: unknown) => {
    const sid = assertString(id, 'Id sorgente')
    const list = await getList()
    if (!list.some((s) => s.id === sid)) return
    await setList(list.filter((s) => s.id !== sid))
    live.delete(sid)
    await removeSourceSnapshot(userData, sid)
    await compose()
  }))

  ipcMain.handle(CHANNELS.setSourceEnabled, guard(async (_e, id: unknown, enabled: unknown) => {
    const sid = assertString(id, 'Id sorgente')
    if (typeof enabled !== 'boolean') throw new Error('Parametro enabled non valido')
    const list = await getList()
    if (!list.some((s) => s.id === sid)) return
    await setList(list.map((s) => (s.id === sid ? { ...s, enabled } : s)))
    await compose()
  }))

  // Istantaneo: unione degli snapshot delle sorgenti attive.
  ipcMain.handle(CHANNELS.getCachedLibrary, guard(() => compose()))

  // Una sola scansione alla volta: stesso insieme di sorgenti → si riusa la promise; altrimenti la precedente viene annullata.
  let current: { key: string; controller: AbortController; promise: Promise<LibraryResult> } | null = null

  ipcMain.handle(CHANNELS.scanAll, guard(async (event) => {
    const list = await getList()
    const todo: Source[] = []
    for (const s of list) if (s.enabled && (await isDir(s.path))) todo.push(s)
    const key = todo.map((s) => s.id).join(',')
    if (current?.key === key) return current.promise
    current?.controller.abort()

    const controller = new AbortController()
    const sender = event.sender
    const promise = (async (): Promise<LibraryResult> => {
      const cache = await getSharedCache(userData)
      for (const src of todo) {
        const result = await scanFolder(
          src.path,
          (done, total) => {
            if (!sender.isDestroyed()) sender.send(CHANNELS.scanProgress, { sourceId: src.id, label: src.label, done, total })
          },
          { cache, signal: controller.signal, persist: (c) => saveCache(userData, c), sourceId: src.id }
        )
        if (!(await getList()).some((s) => s.id === src.id)) continue // rimossa durante la scansione
        live.set(src.id, result)
        await saveSourceSnapshot(userData, src.id, result)
      }
      return compose()
    })()
    const mine = { key, controller, promise }
    current = mine
    try {
      return await promise
    } catch (e) {
      if (controller.signal.aborted) throw new Error('Scansione annullata')
      throw e
    } finally {
      if (current === mine) current = null
    }
  }))

  ipcMain.handle(
    CHANNELS.exportPlaylist,
    guard(async (_e, name: unknown, trackIds: unknown, overwrite: unknown): Promise<ExportResult> => {
      try {
        const playlistName = assertString(name, 'Nome')
        const ids = assertStringArray(trackIds)
        if (typeof overwrite !== 'boolean') throw new Error('Parametro overwrite non valido')
        const tracks = ids.map((id) => activeById.get(id))
        if (tracks.some((t) => !t)) {
          return { status: 'error', crates: [], message: 'Brani non presenti nelle sorgenti attive' }
        }
        return await exportPlaylist(playlistName, tracks as Track[], overwrite)
      } catch (e) {
        return { status: 'error', crates: [], message: (e as Error).message }
      }
    })
  )

  ipcMain.handle(CHANNELS.isSeratoRunning, guard(() => isSeratoRunning()))
}
