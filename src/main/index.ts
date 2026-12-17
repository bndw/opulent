import { app, BrowserWindow, dialog, ipcMain, session } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'
import { STT_EVENT_CHANNEL, type Engine } from '../shared/stt'
import { appPageGuard, lockToPage } from './app-page'
import { openDbClient, type DbClient } from './db/client'
import { threadSpawner } from './db/spawn'
import { registerDbIpc } from './ipc'
import { allowMicrophone } from './mic'
import { openSttClient } from './stt/client'
import { registerSttIpc } from './stt/ipc'

const isDev = !app.isPackaged
const READER_THREADS = 2
const PAGE_URL = isDev
  ? (process.env.VITE_DEV_SERVER_URL ?? 'http://localhost:5173')
  : pathToFileURL(path.join(app.getAppPath(), 'renderer', 'dist', 'index.html'))
      .href

let db: DbClient | undefined

function createWindow() {
  const win = new BrowserWindow({
    width: 880,
    height: 720,
    minWidth: 420,
    minHeight: 480,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  lockToPage(win.webContents, PAGE_URL)
  win.loadURL(PAGE_URL).finally(() => {
    win.show()
    if (isDev) win.webContents.openDevTools({ mode: 'detach' })
  })
}

function openDb(): Promise<DbClient> {
  const dbDir = app.getPath('userData')
  fs.mkdirSync(dbDir, { recursive: true })
  return openDbClient({
    spawn: threadSpawner(
      path.join(__dirname, 'db', 'worker.js'),
      path.join(dbDir, 'app.db')
    ),
    readers: READER_THREADS,
  })
}

function startStt() {
  const modelsDir = path.join(
    isDev ? app.getAppPath() : app.getPath('userData'),
    'models'
  )
  const windows = () => BrowserWindow.getAllWindows()
  const client = openSttClient(
    (engine: Engine) =>
      new Worker(path.join(__dirname, 'stt', 'worker.js'), {
        workerData: { engine, modelsDir },
      }),
    (event) => {
      for (const window of windows()) {
        window.webContents.send(STT_EVENT_CHANNEL, event)
      }
    }
  )
  registerSttIpc(ipcMain, client, appPageGuard(windows, PAGE_URL))
  allowMicrophone(session.defaultSession, PAGE_URL)
}

async function start() {
  try {
    db = await openDb()
  } catch (error) {
    dialog.showErrorBox(
      'Cannot open the database',
      error instanceof Error ? error.message : String(error)
    )
    app.exit(1)
    return
  }
  registerDbIpc(ipcMain, db, {
    windows: () => BrowserWindow.getAllWindows(),
    pageUrl: PAGE_URL,
  })
  startStt()
  createWindow()
  app.on(
    'activate',
    () => BrowserWindow.getAllWindows().length === 0 && createWindow()
  )
}

// A second process would be a second writer on the same database file.
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.whenReady().then(start)
} else {
  app.quit()
}

app.on('before-quit', (event) => {
  if (!db) return
  event.preventDefault()
  const closing = db.close()
  db = undefined
  closing.finally(() => app.quit())
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
