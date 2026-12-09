/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const sourceFile = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/main/services/document/document.service.ts'
)
const source = ts.transpileModule(fs.readFileSync(sourceFile, 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true
  }
}).outputText

function fixture() {
  const base = fs.mkdtempSync(
    path.join(process.env.LOCALAPPDATA || process.cwd(), 'Temp', 'opencode', 'archiva-import-')
  )
  const documentsDir = path.join(base, 'library')
  fs.mkdirSync(documentsDir)
  const originalPath = path.join(base, 'original.pdf')
  fs.writeFileSync(originalPath, '%PDF-1.7\noriginal')
  const db = new DatabaseSync(':memory:')
  db.exec(`
    CREATE TABLE documents (
      id INTEGER PRIMARY KEY,
      filename TEXT UNIQUE,
      path TEXT NOT NULL,
      size INTEGER
    );
    CREATE TABLE document_deletions (
      document_id INTEGER PRIMARY KEY, original_path TEXT NOT NULL, staged_path TEXT NOT NULL
    );
  `)
  const dbService = {
    db,
    documentsDir,
    mutations: 0,
    beginMutation() {
      this.mutations++
      return true
    },
    endMutation() {
      this.mutations--
    }
  }
  const compiled = new Module(sourceFile)
  compiled.filename = sourceFile
  compiled.paths = Module._nodeModulePaths(path.dirname(sourceFile))
  const normalRequire = compiled.require.bind(compiled)
  compiled.require = (id) =>
    id === '../../db/database' ? { getInstance: () => dbService } : normalRequire(id)
  compiled._compile(source, sourceFile)
  return {
    db,
    dbService,
    base,
    documentsDir,
    originalPath,
    service: new compiled.exports.default(),
    close() {
      db.close()
      fs.rmSync(base, { recursive: true, force: true })
    }
  }
}

test('import never overwrites a file already present in storage', async () => {
  const f = fixture()
  try {
    const destination = path.join(f.documentsDir, 'original.pdf')
    fs.writeFileSync(destination, 'keep this file')
    assert.equal(
      (await f.service.addFile({ filename: 'original.pdf', originalPath: f.originalPath })).success,
      false
    )
    assert.equal(fs.readFileSync(destination, 'utf8'), 'keep this file')
    assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM documents').get().count, 0)
    assert.deepEqual(fs.readdirSync(f.documentsDir), ['original.pdf'])
    assert.equal(f.dbService.mutations, 0)
  } finally {
    f.close()
  }
})

test('failed copy leaves no document row, and retry succeeds', async () => {
  const f = fixture()
  try {
    const destination = path.join(f.documentsDir, 'original.pdf')
    fs.mkdirSync(destination)
    assert.equal(
      (await f.service.addFile({ filename: 'original.pdf', originalPath: f.originalPath })).success,
      false
    )
    assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM documents').get().count, 0)
    fs.rmdirSync(destination)
    assert.equal(
      (await f.service.addFile({ filename: 'original.pdf', originalPath: f.originalPath })).success,
      true
    )
    assert.equal(fs.readFileSync(destination, 'utf8'), '%PDF-1.7\noriginal')
    assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM documents').get().count, 1)
    assert.equal(f.dbService.mutations, 0)
  } finally {
    f.close()
  }
})

test(
  'Windows case-only filename collisions cannot replace an existing PDF',
  {
    skip: process.platform !== 'win32'
  },
  async () => {
    const f = fixture()
    try {
      fs.writeFileSync(path.join(f.documentsDir, 'Original.pdf'), 'keep original')
      assert.equal(
        (await f.service.addFile({ filename: 'original.pdf', originalPath: f.originalPath }))
          .success,
        false
      )
      assert.equal(
        fs.readFileSync(path.join(f.documentsDir, 'Original.pdf'), 'utf8'),
        'keep original'
      )
      assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM documents').get().count, 0)
    } finally {
      f.close()
    }
  }
)

test('import rejects path traversal and invalid PDF names', async () => {
  const f = fixture()
  try {
    for (const filename of ['../outside.pdf', 'other.txt', 'CON.pdf', 'another?.pdf']) {
      assert.equal(
        (await f.service.addFile({ filename, originalPath: f.originalPath })).success,
        false
      )
    }
    assert.equal(fs.existsSync(path.join(f.base, 'outside.pdf')), false)
    assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM documents').get().count, 0)
  } finally {
    f.close()
  }
})

test('database rejection removes the staged and final copies', async () => {
  const f = fixture()
  try {
    f.db.exec(`
      CREATE TRIGGER reject_import BEFORE INSERT ON documents
      BEGIN SELECT RAISE(ABORT, 'write failed'); END;
    `)
    assert.equal(
      (await f.service.addFile({ filename: 'original.pdf', originalPath: f.originalPath })).success,
      false
    )
    assert.deepEqual(fs.readdirSync(f.documentsDir), [])
    assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM documents').get().count, 0)
    assert.equal(f.dbService.mutations, 0)
  } finally {
    f.close()
  }
})
