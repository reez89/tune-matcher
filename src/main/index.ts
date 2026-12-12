import { app, BrowserWindow, protocol, session } from 'electron'
import { homedir } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { registerIpc } from './ipc'
import { createLibrary } from './library'
import { detectAppleMusicFolder } from './appleMusic'
import { serveAudio } from './audio'
import { isTrustedUrl } from './validate'

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    title: 'Tune Matcher',
    backgroundColor: '#0E0F13',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  if (process.env['TM_DEBUG'] === '1') {
    win.webContents.on('console-message', (event) => {
      if (event.level === 'warning' || event.level === 'error') {
        console.log(`[renderer ${event.level}] ${event.message} (${event.sourceId}:${event.lineNumber})`)
      }
    })
    win.webContents.on('did-finish-load', () => console.log('[main] renderer caricato'))
    win.webContents.on('render-process-gone', (_e, d) => console.log('[main] render-process-gone', d.reason))
  }

  win.once('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  // Nessuna navigazione fuori dal renderer atteso (origin esatto in dev, file esatto in prod); niente webview.
  const block = (event: { preventDefault: () => void }, url: string): void => {
    if (!isTrustedUrl(url, trusted)) event.preventDefault()
  }
  win.webContents.on('will-navigate', block)
  win.webContents.on('will-redirect', block)
  win.webContents.on('will-attach-webview', (event) => event.preventDefault())

  if (rendererUrl) win.loadURL(rendererUrl)
  else win.loadFile(indexFile)
}

const rendererUrl = process.env['ELECTRON_RENDERER_URL']
const indexFile = join(__dirname, '../renderer/index.html')
const trusted = { rendererUrl, indexFileUrl: pathToFileURL(indexFile).href }

protocol.registerSchemesAsPrivileged([
  { scheme: 'tm-audio', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }
])

app.whenReady().then(() => {
  // La Libreria inizia subito a caricare impostazioni e snapshot; i suoi metodi aspettano da soli.
  const library = createLibrary({
    userDataDir: app.getPath('userData'),
    detectAppleMusic: () => detectAppleMusicFolder(homedir())
  })
  // tm-audio://track/<encodeURIComponent(id)>: serve solo i brani attivi.
  protocol.handle('tm-audio', (req) => {
    let id: string
    try {
      const url = new URL(req.url)
      if (url.hostname !== 'track') return new Response('Not found', { status: 404 })
      id = decodeURIComponent(url.pathname.slice(1))
    } catch {
      return new Response('Bad request', { status: 400 })
    }
    return serveAudio(id, req.headers.get('range'), async (tid) => (await library.activeTrack(tid))?.path)
  })
  // L'app non usa permessi (camera, geolocalizzazione, ecc.): nega tutto.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  registerIpc(trusted, library)
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
