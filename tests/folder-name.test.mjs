import { loadTypeScript } from './helpers/load-typescript.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { validateFolderName } = loadTypeScript('src/shared/validation/folder-name.ts')

test('folder names are trimmed before validating their length', () => {
  assert.deepEqual(validateFolderName('  Références  '), { name: 'Références' })
  assert.deepEqual(validateFolderName('  '), { name: '', error: 'Nom trop court' })
  assert.deepEqual(validateFolderName(' a '), { name: 'a', error: 'Nom trop court' })
  assert.deepEqual(validateFolderName(`  ${'x'.repeat(100)}  `), { name: 'x'.repeat(100) })
  assert.deepEqual(validateFolderName('x'.repeat(101)), {
    name: 'x'.repeat(101),
    error: 'Nom trop long'
  })
})
