import { loadTypeScript } from './helpers/load-typescript.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { validateRenameFilename } = loadTypeScript('src/shared/validation/rename-filename.ts')

test('PDF rename normalizes the form value before checking the filename', () => {
  assert.deepEqual(validateRenameFilename('  Rapport.PDF  '), { filename: 'Rapport.pdf' })
  assert.deepEqual(validateRenameFilename('  '), {
    filename: '.pdf',
    error: 'Choisissez un nom de fichier PDF valide.'
  })
})

test('PDF rename rejects path characters, reserved names, and oversized UTF-8 filenames', () => {
  for (const name of ['../outside', 'sub/file', 'foo\\bar', 'invalid?', 'CON', 'lpt1.pdf']) {
    assert.match(validateRenameFilename(name).error, /valide/)
  }
  assert.equal(validateRenameFilename('x'.repeat(251)).error, undefined)
  assert.match(validateRenameFilename('é'.repeat(126)).error, /255 octets/)
})
