import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const filename = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/renderer/src/components/document/modal/rename-filename.ts'
)
const compiled = new Module(filename)
compiled.filename = filename
compiled.paths = Module._nodeModulePaths(path.dirname(filename))
compiled._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText,
  filename
)
const { validateRenameFilename } = compiled.exports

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
