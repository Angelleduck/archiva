import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const filename = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/renderer/src/components/folder/modal/folder-name.ts'
)
const compiled = new Module(filename)
compiled.filename = filename
compiled.paths = Module._nodeModulePaths(path.dirname(filename))
compiled._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS }
  }).outputText,
  filename
)
const { validateFolderName } = compiled.exports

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
