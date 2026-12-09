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
  register(
    {
      getById: (id) => (id === 12 ? { filename: 'example.pdf', path: file } : undefined),
      addFile: async (args) => {
        attempts.push(args)
        return { success: true }
      }
    },
    (channel, handler) => handlers.set(channel, handler)
  )
  const byId = await handlers.get('document:view')({}, 12)
  assert.equal(byId.success, true)
  assert.equal(Buffer.from(byId.data).toString(), '%PDF-1.7\n')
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
  assert.equal(
    (await handlers.get('document:preview')({}, selected.data[0].previewToken)).success,
    true
  )
  assert.equal((await handlers.get('document:open')({}, 12)).success, true)
  assert.equal((await handlers.get('document:open')({}, 13)).success, false)
  assert.deepEqual(opened, [file])
  fs.unlinkSync(file)
  assert.equal((await handlers.get('document:view')({}, 12)).success, false)
})
