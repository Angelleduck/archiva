/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadTypeScript } from './helpers/load-typescript.mjs'

function fixture(addFile = async () => ({ success: true })) {
  const handlers = new Map()
  let nextSelection = []
  const { registerDocumentIpc } = loadTypeScript('src/main/ipc/document.ipc.ts', {
    electron: {
      ipcMain: {},
      shell: {},
      dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: nextSelection }) }
    }
  })
  const register = (channel, handler) => handlers.set(channel, handler)
  const close = registerDocumentIpc({ addFile }, register, register)
  const invoke = (channel, ...args) => handlers.get(channel)({}, ...args)
  return {
    close,
    invoke,
    async select(...names) {
      nextSelection = names.map((name) => `C:/test-only/${name}`)
      return (await invoke('document:select-files')).data
    }
  }
}

test('a new selection cannot invalidate pending files in an earlier import', async () => {
  const copying = Promise.withResolvers()
  const started = Promise.withResolvers()
  const imported = []
  const f = fixture(async ({ filename }) => {
    if (filename === 'large.pdf') {
      started.resolve()
      await copying.promise
    }
    imported.push(filename)
    return { success: true }
  })
  const original = await f.select('large.pdf', 'remaining.pdf')
  const first = f.invoke('document:import', [original[0]])
  await started.promise
  const light = await f.select('light.pdf')
  assert.deepEqual((await f.invoke('document:import', light)).filesNotImported, [])
  copying.resolve()
  assert.deepEqual((await first).filesNotImported, [])
  assert.deepEqual((await f.invoke('document:import', [original[1]])).filesNotImported, [])
  assert.deepEqual(imported, ['light.pdf', 'large.pdf', 'remaining.pdf'])
})

test('selection cleanup revokes only the named files and logout revokes all remaining files', async () => {
  const f = fixture()
  const first = await f.select('first.pdf', 'kept.pdf')
  const second = await f.select('second.pdf')
  f.invoke('document:release-selection', [first[0].previewToken])
  assert.deepEqual((await f.invoke('document:import', [first[0]])).filesNotImported, [
    'Sélection expirée ou invalide'
  ])
  assert.deepEqual((await f.invoke('document:import', [first[1]])).filesNotImported, [])
  assert.deepEqual((await f.invoke('document:import', second)).filesNotImported, [])
  f.close()
  assert.deepEqual((await f.invoke('document:import', second)).filesNotImported, [
    'Sélection expirée ou invalide'
  ])
  // Revocation remains harmless after logout and rejects malformed input safely.
  f.invoke('document:release-selection', null)
  f.invoke('document:release-selection', [second[0].previewToken, null, {}])
})

test('failed imports retain their selection for retry after another file is selected', async () => {
  let attempts = 0
  const f = fixture(async () => ({ success: ++attempts > 1 }))
  const original = await f.select('retry.pdf')
  assert.equal((await f.invoke('document:import', original)).filesNotImported.length, 1)
  await f.select('other.pdf')
  assert.deepEqual((await f.invoke('document:import', original)).filesNotImported, [])
})
