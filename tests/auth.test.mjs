/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function loadTypeScript(relativePath, stubs = {}) {
  const filename = path.join(root, relativePath)
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    }
  }).outputText
  const compiled = new Module(filename)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(path.dirname(filename))
  const normalRequire = compiled.require.bind(compiled)
  compiled.require = (id) => (id in stubs ? stubs[id] : normalRequire(id))
  compiled._compile(source, filename)
  return compiled.exports
}

function fixture() {
  const db = new DatabaseSync(':memory:')
  const { AuthService } = loadTypeScript('src/main/services/auth/auth.service.ts', {
    '../../db/database': { getInstance: () => ({ db }) }
  })
  return { db, AuthService, auth: new AuthService(db) }
}

test('first registration persists only a salted hash; a new session starts locked', async () => {
  const { db, AuthService, auth } = fixture()
  try {
    assert.deepEqual(auth.status(), { registered: false, authenticated: false })
    assert.equal((await auth.register('owner', 'strong-passphrase')).success, true)
    const saved = db.prepare('SELECT username, salt, password_hash FROM local_account').get()
    assert.equal(saved.username, 'owner')
    assert.ok(saved.salt.length >= 32)
    assert.ok(saved.password_hash.length >= 128)
    assert.notEqual(saved.password_hash, 'strong-passphrase')
    assert.equal(auth.status().authenticated, true)

    const nextSession = new AuthService(db)
    assert.deepEqual(nextSession.status(), { registered: true, authenticated: false })
    assert.equal((await nextSession.register('other', 'different-passphrase')).success, false)
    assert.equal((await nextSession.login('owner', 'strong-passphrase')).success, true)
    nextSession.logout()
    assert.deepEqual(nextSession.status(), { registered: true, authenticated: false })
  } finally {
    db.close()
  }
})

test('rejects invalid registration and wrong credentials without granting access', async () => {
  const { db, auth } = fixture()
  try {
    assert.equal((await auth.register('ab', 'strong-passphrase')).success, false)
    assert.equal((await auth.register('owner', 'short')).success, false)
    assert.equal((await auth.register('owner', 'strong-passphrase')).success, true)
    auth.logout()
    assert.equal((await auth.login('other', 'strong-passphrase')).success, false)
    assert.equal((await auth.login('owner', 'incorrect-passphrase')).success, false)
    assert.equal(auth.isAuthenticated(), false)
  } finally {
    db.close()
  }
})

test('rate limits repeated failed logins', async () => {
  const { db, auth } = fixture()
  try {
    await auth.register('owner', 'strong-passphrase')
    auth.logout()
    for (let attempt = 0; attempt < 5; attempt++) {
      assert.equal((await auth.login('owner', 'incorrect-passphrase')).success, false)
    }
    const locked = await auth.login('owner', 'strong-passphrase')
    assert.equal(locked.success, false)
    assert.match(locked.message, /Trop de tentatives/)
  } finally {
    db.close()
  }
})

test('logout invalidates an in-flight login', async () => {
  const { db, auth } = fixture()
  try {
    await auth.register('owner', 'strong-passphrase')
    auth.logout()
    const pending = auth.login('owner', 'strong-passphrase')
    auth.logout()
    assert.equal((await pending).success, false)
    assert.equal(auth.isAuthenticated(), false)
  } finally {
    db.close()
  }
})

test('data IPC handlers reject calls when locked, including after logout', () => {
  const handlers = new Map()
  let authenticated = false
  const ipcMain = {
    handle(channel, handler) {
      handlers.set(channel, handler)
    }
  }
  const { registerIpc } = loadTypeScript('src/main/ipc.ts', {
    electron: { ipcMain },
    './ipc/auth.ipc': {
      registerAuthIpc: (_service, handle) => handle('auth:status', () => ({ registered: true }))
    },
    './ipc/document.ipc': {
      registerDocumentIpc: (_service, handle, localHandle) => {
        handle('document:get-all', () => 'documents')
        localHandle('document:close-view', () => 'closed')
        return () => {}
      }
    },
    './ipc/folder.ipc': {
      registerFolderIpc: (_service, handle) => handle('folder:get', () => 'folder')
    },
    './ipc/store.ipc': {
      registerStoreIpc: (_service, handle) => handle('store:get', () => 'settings')
    }
  })
  registerIpc({
    authService: { isAuthenticated: () => authenticated },
    isTrustedSender: (event) => event.trusted === true
  })
  assert.deepEqual(handlers.get('auth:status')({ trusted: true }), { registered: true })
  assert.throws(() => handlers.get('auth:status')({ trusted: false }), /UNTRUSTED_SENDER/)
  for (const channel of ['document:get-all', 'folder:get', 'store:get']) {
    assert.throws(() => handlers.get(channel)({ trusted: true }), /AUTH_REQUIRED/)
  }
  authenticated = true
  assert.throws(() => handlers.get('document:get-all')({ trusted: false }), /UNTRUSTED_SENDER/)
  assert.equal(handlers.get('document:get-all')({ trusted: true }), 'documents')
  authenticated = false
  assert.throws(() => handlers.get('document:get-all')({ trusted: true }), /AUTH_REQUIRED/)
  assert.equal(handlers.get('document:close-view')({ trusted: true }), 'closed')
  assert.throws(() => handlers.get('document:close-view')({ trusted: false }), /UNTRUSTED_SENDER/)
})
