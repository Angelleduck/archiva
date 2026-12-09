import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

test('folder documents are filtered and paginated in the database', () => {
  const filename = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../src/main/services/folder/folder.service.ts'
  )
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    }
  }).outputText
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(`
      CREATE TABLE documents (id INTEGER PRIMARY KEY, filename TEXT, path TEXT, created_at TEXT, size INTEGER);
      CREATE TABLE document_folders (folder_id INTEGER, document_id INTEGER);
    `)
    for (let id = 1; id <= 45; id++) {
      db.prepare('INSERT INTO documents (id, filename) VALUES (?, ?)').run(id, `report-${id}.pdf`)
      db.prepare('INSERT INTO document_folders (folder_id, document_id) VALUES (1, ?)').run(id)
    }
    const compiled = new Module(filename)
    compiled.filename = filename
    compiled.paths = Module._nodeModulePaths(path.dirname(filename))
    const normalRequire = compiled.require.bind(compiled)
    compiled.require = (id) =>
      id === '../../db/database' ? { getInstance: () => ({ db }) } : normalRequire(id)
    compiled._compile(source, filename)
    const service = new compiled.exports.default()
    const page = service.getFolderDocuments('1', 2, '')
    assert.equal(page.success, true)
    assert.equal(page.total, 45)
    assert.equal(page.data.length, 20)
    assert.equal(page.data[0].id, 25)
    const filtered = service.getFolderDocuments('1', 1, 'report-2')
    assert.equal(filtered.total, 11)
    assert.equal(filtered.data.length, 11)
  } finally {
    db.close()
  }
})
