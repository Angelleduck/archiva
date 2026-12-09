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
  const folder = fs.mkdtempSync(
    path.join(process.env.LOCALAPPDATA || process.cwd(), 'Temp', 'opencode', 'archiva-rename-')
  )
  const db = new DatabaseSync(':memory:')
  db.exec(`
    CREATE TABLE documents (id INTEGER PRIMARY KEY, filename TEXT UNIQUE, path TEXT NOT NULL);
    CREATE TABLE document_deletions (
      document_id INTEGER PRIMARY KEY,
      original_path TEXT NOT NULL,
      staged_path TEXT NOT NULL
    );
  `)
  const dbService = {
    db,
    documentsDir: folder,
    migrationInProgress: false,
    mutations: 0,
    beginMutation() {
      if (this.migrationInProgress) return false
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
    folder,
    db,
    dbService,
    service: new compiled.exports.default(),
    add(name, contents) {
      const file = path.join(folder, name)
      fs.writeFileSync(file, contents)
      return Number(
        db.prepare('INSERT INTO documents (filename, path) VALUES (?, ?)').run(name, file)
          .lastInsertRowid
      )
    },
    close() {
      db.close()
      fs.rmSync(folder, { recursive: true, force: true })
    }
  }
}

test('renames the PDF and both database fields', () => {
  const f = fixture()
  try {
    const id = f.add('old.pdf', 'a document')
    assert.equal(f.service.editDocumentTitle(id, 'new.pdf').success, true)
    assert.equal(fs.existsSync(path.join(f.folder, 'old.pdf')), false)
    assert.equal(fs.readFileSync(path.join(f.folder, 'new.pdf'), 'utf8'), 'a document')
    assert.deepEqual(
      { ...f.db.prepare('SELECT filename, path FROM documents WHERE id = ?').get(id) },
      { filename: 'new.pdf', path: path.join(f.folder, 'new.pdf') }
    )
    assert.equal(f.dbService.mutations, 0)
  } finally {
    f.close()
  }
})

test('does not overwrite an existing file', () => {
  const f = fixture()
  try {
    const id = f.add('old.pdf', 'original')
    fs.writeFileSync(path.join(f.folder, 'new.pdf'), 'unrelated')
    assert.equal(f.service.editDocumentTitle(id, 'new.pdf').success, false)
    assert.equal(fs.readFileSync(path.join(f.folder, 'new.pdf'), 'utf8'), 'unrelated')
    assert.equal(fs.readFileSync(path.join(f.folder, 'old.pdf'), 'utf8'), 'original')
    assert.equal(
      f.db.prepare('SELECT filename FROM documents WHERE id = ?').get(id).filename,
      'old.pdf'
    )
  } finally {
    f.close()
  }
})

test('removes the new copy and preserves the old document if the database rejects the rename', () => {
  const f = fixture()
  try {
    const id = f.add('old.pdf', 'original')
    f.db.exec(`
      CREATE TRIGGER reject_rename BEFORE UPDATE ON documents
      BEGIN SELECT RAISE(ABORT, 'write failed'); END;
    `)
    assert.equal(f.service.editDocumentTitle(id, 'new.pdf').success, false)
    assert.equal(fs.existsSync(path.join(f.folder, 'new.pdf')), false)
    assert.equal(fs.readFileSync(path.join(f.folder, 'old.pdf'), 'utf8'), 'original')
    assert.equal(
      f.db.prepare('SELECT path FROM documents WHERE id = ?').get(id).path,
      path.join(f.folder, 'old.pdf')
    )
  } finally {
    f.close()
  }
})

test('rejects paths outside the document folder and missing originals', () => {
  const f = fixture()
  try {
    const id = f.add('old.pdf', 'original')
    for (const name of ['../outside.pdf', 'sub/other.pdf', '..\\outside.pdf', 'file:stream.pdf']) {
      assert.equal(f.service.editDocumentTitle(id, name).success, false)
    }
    fs.unlinkSync(path.join(f.folder, 'old.pdf'))
    assert.equal(f.service.editDocumentTitle(id, 'new.pdf').success, false)
    assert.equal(
      f.db.prepare('SELECT filename FROM documents WHERE id = ?').get(id).filename,
      'old.pdf'
    )
  } finally {
    f.close()
  }
})

test('rename does not impose PDF filename rules on direct service calls', () => {
  const f = fixture()
  try {
    const id = f.add('old.pdf', 'original')
    assert.equal(f.service.editDocumentTitle(id, 'notes.txt').success, true)
    assert.equal(fs.readFileSync(path.join(f.folder, 'notes.txt'), 'utf8'), 'original')
  } finally {
    f.close()
  }
})

test('repairs a record whose previous title did not match its stored PDF', () => {
  const f = fixture()
  try {
    const id = f.add('original.pdf', 'content')
    f.db.prepare('UPDATE documents SET filename = ? WHERE id = ?').run('stale.pdf', id)
    assert.equal(f.service.editDocumentTitle(id, 'correct.pdf').success, true)
    assert.equal(fs.existsSync(path.join(f.folder, 'original.pdf')), false)
    assert.equal(fs.readFileSync(path.join(f.folder, 'correct.pdf'), 'utf8'), 'content')
    assert.deepEqual(
      { ...f.db.prepare('SELECT filename, path FROM documents WHERE id = ?').get(id) },
      { filename: 'correct.pdf', path: path.join(f.folder, 'correct.pdf') }
    )
  } finally {
    f.close()
  }
})

test('keeps the PDF when only its filename casing changes', () => {
  const f = fixture()
  try {
    const id = f.add('old.pdf', 'content')
    assert.equal(f.service.editDocumentTitle(id, 'OLD.pdf').success, true)
    assert.equal(fs.readFileSync(path.join(f.folder, 'OLD.pdf'), 'utf8'), 'content')
    assert.equal(
      f.db.prepare('SELECT path FROM documents WHERE id = ?').get(id).path,
      path.join(f.folder, 'OLD.pdf')
    )
  } finally {
    f.close()
  }
})
