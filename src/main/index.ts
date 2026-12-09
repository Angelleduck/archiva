import { app, shell, BrowserWindow, dialog } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

import store from './store/store'
import { registerIpc } from './ipc'
import DocumentService from './services/document/document.service'
import FolderService from './services/folder/folder.service'
import StoreService from './services/store/store.service'
import { AuthService } from './services/auth/auth.service'

const rendererFile = join(__dirname, '../renderer/index.html')
const devRendererUrl = is.dev && process.env['ELECTRON_RENDERER_URL']
const rendererUrl = devRendererUrl || pathToFileURL(rendererFile).href
const trustedPage = new URL(rendererUrl).href.split('#')[0]

function createWindow(authService: AuthService, closeViews: () => void): BrowserWindow {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })
  mainWindow.on('closed', () => {
    authService.logout()
    closeViews()
  })
  mainWindow.webContents.on('did-start-navigation', (details) => {
    if (details.isMainFrame && !details.isSameDocument) closeViews()
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.split('#')[0] !== trustedPage) event.preventDefault()
  })
  mainWindow.webContents.setWindowOpenHandler((details) => {
    try {
      if (['http:', 'https:', 'mailto:'].includes(new URL(details.url).protocol)) {
        void shell.openExternal(details.url).catch((error) => console.error(error))
      }
    } catch {
      // Invalid or unsupported links must never reach the operating system.
    }
    return { action: 'deny' }
  })
  mainWindow.webContents.session.setPermissionRequestHandler(
    (_webContents, _permission, callback) => {
      callback(false)
    }
  )

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (devRendererUrl) {
    mainWindow.loadURL(rendererUrl)
  } else {
    mainWindow.loadFile(rendererFile)
  }
  return mainWindow
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.

app.whenReady().then(async () => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.syntaxhorizon.archiva')

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  if (!store.has('path')) {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: 'Choose where to store your documents',
      buttonLabel: 'Select Folder'
    })

    if (canceled || filePaths.length === 0) {
      app.quit() // directory is required, can't continue
      return
    }
    store.set('path', filePaths[0])
  }

  const authService = new AuthService()
  let trustedWindow: BrowserWindow
  const closeViews = registerIpc({
    documentService: new DocumentService(),
    folderService: new FolderService(),
    storeService: new StoreService(),
    authService,
    isTrustedSender: (event) =>
      !!trustedWindow &&
      !trustedWindow.isDestroyed() &&
      event.sender === trustedWindow.webContents &&
      event.senderFrame === trustedWindow.webContents.mainFrame &&
      event.senderFrame.url.split('#')[0] === trustedPage
  })

  trustedWindow = createWindow(authService, closeViews)

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0)
      trustedWindow = createWindow(authService, closeViews)
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.
