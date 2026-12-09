/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import Module from 'node:module'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function loadIpc(electron) {
  const filename = path.join(root, 'src/main/ipc/document.ipc.ts')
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
  const requireModule = compiled.require.bind(compiled)
  compiled.require = (id) => (id === 'electron' ? electron : requireModule(id))
  compiled._compile(source, filename)
  return compiled.exports.registerDocumentIpc
}

test('PDF preview reads only documents found by ID or selected by the dialog', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'archiva-viewer-'))
  t.after(() => fs.rmSync(directory, { recursive: true }))
  const file = path.join(directory, 'example.pdf')
  fs.writeFileSync(file, '%PDF-1.7\n')
  const handlers = new Map()
  const opened = []
  const attempts = []
  const register = loadIpc({
    ipcMain: {},
    dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [file] }) },
    shell: {
      openPath: async (target) => {
        opened.push(target)
        return ''
      }
    }
  })
  const addHandler = (channel, handler) => handlers.set(channel, handler)
  const closeViews = register(
    {
      getById: (id) => (id === 12 ? { filename: 'example.pdf', path: file } : undefined),
      addFile: async (args) => {
        attempts.push(args)
        return { success: true }
      }
    },
    addHandler,
    addHandler
  )
  const byId = await handlers.get('document:view')({}, 12)
  assert.equal(byId.success, true)
  assert.equal(byId.length, 9)
  const firstBytes = await handlers.get('document:read-range')({}, byId.handle, 0, byId.length)
  assert.equal(Buffer.from(firstBytes).toString(), '%PDF-1.7\n')
  await assert.rejects(handlers.get('document:read-range')({}, file, 0, 1), /Plage/)
  for (const [begin, end] of [
    [-1, 1],
    [1, 1],
    [0, 10],
    [0.5, 2],
    [0, 524289]
  ]) {
    await assert.rejects(handlers.get('document:read-range')({}, byId.handle, begin, end), /Plage/)
  }
  handlers.get('document:close-view')({}, byId.handle)
  await assert.rejects(handlers.get('document:read-range')({}, byId.handle, 0, 1), /Plage/)
  assert.equal((await handlers.get('document:view')({}, 13)).success, false)
  assert.equal((await handlers.get('document:preview')({}, file)).success, false)
  const selected = await handlers.get('document:select-files')()
  // The main process, not renderer-provided paths/names, determines the source.
  // This test's service is a stub: only the arguments reaching it matter.
  const imported = await handlers.get('document:import')({}, [
    { previewToken: selected.data[0].previewToken, filename: '../outside.pdf', path: '/private' }
  ])
  assert.deepEqual(imported.filesNotImported, [])
  assert.deepEqual(attempts, [{ filename: 'example.pdf', originalPath: file }])
  assert.deepEqual(
    (await handlers.get('document:import')({}, [{ previewToken: '/private' }])).filesNotImported,
    ['Sélection expirée ou invalide']
  )
  const preview = await handlers.get('document:preview')({}, selected.data[0].previewToken)
  assert.equal(preview.success, true)
  closeViews()
  await assert.rejects(handlers.get('document:read-range')({}, preview.handle, 0, 1), /Plage/)
  assert.equal(
    (await handlers.get('document:preview')({}, selected.data[0].previewToken)).success,
    false
  )
  assert.equal((await handlers.get('document:open')({}, 12)).success, true)
  assert.equal((await handlers.get('document:open')({}, 13)).success, false)
  assert.deepEqual(opened, [file])
  fs.unlinkSync(file)
  assert.equal((await handlers.get('document:view')({}, 12)).success, false)
})

test('large PDFs are served in bounded chunks and changed files invalidate the view', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'archiva-large-viewer-'))
  t.after(() => fs.rmSync(directory, { recursive: true }))
  const file = path.join(directory, 'large.pdf')
  fs.writeFileSync(file, '%PDF-1.7\n')
  fs.truncateSync(file, 128 * 1024 * 1024)
  const handlers = new Map()
  const addHandler = (channel, handler) => handlers.set(channel, handler)
  loadIpc({ ipcMain: {}, dialog: {}, shell: {} })(
    { getById: () => ({ filename: 'large.pdf', path: file }) },
    addHandler,
    addHandler
  )
  const view = await handlers.get('document:view')({}, 1)
  assert.equal(view.success, true)
  assert.equal(view.length, 128 * 1024 * 1024)
  assert.equal(view.data, undefined)
  const chunk = await handlers.get('document:read-range')({}, view.handle, 0, 256 * 1024)
  assert.equal(chunk.length, 256 * 1024)
  assert.equal(Buffer.from(chunk.subarray(0, 9)).toString(), '%PDF-1.7\n')
  await assert.rejects(
    handlers.get('document:read-range')({}, view.handle, 0, 512 * 1024 + 1),
    /Plage/
  )
  fs.truncateSync(file, 128 * 1024 * 1024 - 1)
  await assert.rejects(handlers.get('document:read-range')({}, view.handle, 0, 1), /changé/)
})

test('a view closed during an in-flight read does not return its bytes', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'archiva-revoked-viewer-'))
  t.after(() => fs.rmSync(directory, { recursive: true }))
  const file = path.join(directory, 'example.pdf')
  fs.writeFileSync(file, '%PDF-1.7\n')
  const handlers = new Map()
  const addHandler = (channel, handler) => handlers.set(channel, handler)
  loadIpc({ ipcMain: {}, dialog: {}, shell: {} })(
    { getById: () => ({ filename: 'example.pdf', path: file }) },
    addHandler,
    addHandler
  )
  const view = await handlers.get('document:view')({}, 1)
  let readStarted
  const started = new Promise((resolve) => {
    readStarted = resolve
  })
  let resumeRead
  const open = fs.promises.open
  fs.promises.open = async (...args) => {
    const handle = await open(...args)
    const read = handle.read.bind(handle)
    handle.read = async (...readArgs) => {
      readStarted()
      await new Promise((resolve) => {
        resumeRead = resolve
      })
      return read(...readArgs)
    }
    return handle
  }
  try {
    const pending = handlers.get('document:read-range')({}, view.handle, 0, 9)
    await started
    handlers.get('document:close-view')({}, view.handle)
    resumeRead()
    await assert.rejects(pending, /session de lecture/)
  } finally {
    resumeRead?.()
    fs.promises.open = open
  }
})
