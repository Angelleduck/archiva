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
    path.join(process.env.LOCALAPPDATA || process.cwd(), 'Temp', 'opencode', 'archiva-delete-')
  )
  const db = new DatabaseSync(':memory:')
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE documents (
      id INTEGER PRIMARY KEY,
      filename TEXT UNIQUE,
      path TEXT NOT NULL,
      size INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE folders (id INTEGER PRIMARY KEY);
    CREATE TABLE document_folders (
      document_id INTEGER REFERENCES documents(id) ON DELETE CASCADE,
      folder_id INTEGER REFERENCES folders(id) ON DELETE CASCADE
    );
    CREATE TABLE document_deletions (
      document_id INTEGER PRIMARY KEY,
      original_path TEXT NOT NULL,
      staged_path TEXT NOT NULL
    );
    INSERT INTO folders(id) VALUES (1), (2);
  `)
  db.transaction = (callback) => () => {
    db.exec('BEGIN')
    try {
      callback()
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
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
  const Service = compiled.exports.default

  return {
    folder,
    db,
    dbService,
    Service,
    service: new Service(),
    add(name, contents = 'PDF content') {
      const file = path.join(folder, name)
      fs.writeFileSync(file, contents)
      const id = Number(
        db.prepare('INSERT INTO documents (filename, path) VALUES (?, ?)').run(name, file)
          .lastInsertRowid
      )
      db.prepare('INSERT INTO document_folders VALUES (?, 1), (?, 2)').run(id, id)
      return { id, filename: name, path: file }
    },
    stagedFiles() {
      return fs.readdirSync(folder).filter((name) => name.startsWith('.archiva-delete-'))
    },
    close() {
      db.close()
      fs.rmSync(folder, { recursive: true, force: true })
    }
  }
}

test('empty-library stats report a numeric zero for storage', () => {
  const f = fixture()
  try {
    const result = f.service.getStats()
    assert.equal(result.success, true)
    assert.equal(result.data.total_size, 0)
    assert.equal(result.data.total_file, 0)
  } finally {
    f.close()
  }
})

test('deletes stored copies and all folder associations, but not the imported original', async () => {
  const f = fixture()
  try {
    const original = path.join(f.folder, 'outside-source.pdf')
    fs.writeFileSync(original, 'user original')
    const doc = f.add('stored.pdf')
    assert.equal((await f.service.deleteSingleFile({ ...doc, path: original })).success, true)
    assert.equal(fs.existsSync(doc.path), false)
    assert.equal(fs.readFileSync(original, 'utf8'), 'user original')
    assert.equal(f.db.prepare('SELECT id FROM documents WHERE id = ?').get(doc.id), undefined)
    assert.equal(f.db.prepare('SELECT * FROM document_folders').all().length, 0)
    assert.equal(f.db.prepare('SELECT * FROM document_deletions').all().length, 0)
    assert.deepEqual(f.stagedFiles(), [])
  } finally {
    f.close()
  }
})

test('deletes a stale database entry if its PDF was already missing', async () => {
  const f = fixture()
  try {
    const doc = f.add('missing.pdf')
    fs.unlinkSync(doc.path)
    const result = await f.service.deleteSingleFile(doc)
    assert.equal(result.success, true)
    assert.match(result.warning, /déjà absent/)
    assert.equal(f.db.prepare('SELECT id FROM documents WHERE id = ?').get(doc.id), undefined)
  } finally {
    f.close()
  }
})

test('restores staged files and database associations if the DB deletion fails', async () => {
  const f = fixture()
  try {
    const doc = f.add('protected.pdf')
    f.db.exec(`
      CREATE TRIGGER reject_delete BEFORE DELETE ON documents
      BEGIN SELECT RAISE(ABORT, 'write failed'); END;
    `)
    assert.equal((await f.service.deleteSingleFile(doc)).success, false)
    assert.equal(fs.readFileSync(doc.path, 'utf8'), 'PDF content')
    assert.equal(f.db.prepare('SELECT * FROM document_folders').all().length, 2)
    assert.deepEqual(f.stagedFiles(), [])
    assert.equal(f.db.prepare('SELECT * FROM document_deletions').all().length, 0)
  } finally {
    f.close()
  }
})

test('bulk deletion is all-or-nothing when one file cannot be staged', async () => {
  const f = fixture()
  const rename = fs.renameSync
  try {
    const first = f.add('one.pdf')
    const second = f.add('two.pdf')
    let calls = 0
    fs.renameSync = (...args) => {
      if (++calls === 2) throw new Error('staging failed')
      return rename(...args)
    }
    assert.equal((await f.service.deleteMultipleFiles([first, second])).success, false)
    assert.equal(fs.existsSync(first.path), true)
    assert.equal(fs.existsSync(second.path), true)
    assert.equal(f.db.prepare('SELECT id FROM documents').all().length, 2)
    assert.deepEqual(f.stagedFiles(), [])
  } finally {
    fs.renameSync = rename
    f.close()
  }
})

test('bulk deletion commits all documents and folder links together', async () => {
  const f = fixture()
  try {
    const first = f.add('one.pdf')
    const second = f.add('two.pdf')
    const result = await f.service.deleteMultipleFiles([first, second])
    assert.equal(result.success, true)
    assert.equal(f.db.prepare('SELECT id FROM documents').all().length, 0)
    assert.equal(f.db.prepare('SELECT * FROM document_folders').all().length, 0)
    assert.equal(fs.existsSync(first.path), false)
    assert.equal(fs.existsSync(second.path), false)
  } finally {
    f.close()
  }
})

test('startup recovers files staged before the database commit', () => {
  const f = fixture()
  try {
    const doc = f.add('interrupted.pdf')
    const staged = path.join(f.folder, '.archiva-delete-recovery')
    f.db.prepare('INSERT INTO document_deletions VALUES (?, ?, ?)').run(doc.id, doc.path, staged)
    fs.renameSync(doc.path, staged)
    new f.Service()
    assert.equal(fs.existsSync(doc.path), true)
    assert.equal(fs.existsSync(staged), false)
    assert.equal(f.db.prepare('SELECT * FROM document_deletions').all().length, 0)
  } finally {
    f.close()
  }
})

test('startup finishes cleanup after the database commit', () => {
  const f = fixture()
  try {
    const doc = f.add('committed.pdf')
    const staged = path.join(f.folder, '.archiva-delete-recovery')
    f.db.prepare('INSERT INTO document_deletions VALUES (?, ?, ?)').run(doc.id, doc.path, staged)
    fs.renameSync(doc.path, staged)
    f.db.prepare('DELETE FROM documents WHERE id = ?').run(doc.id)
    new f.Service()
    assert.equal(fs.existsSync(staged), false)
    assert.equal(f.db.prepare('SELECT * FROM document_deletions').all().length, 0)
  } finally {
    f.close()
  }
})

test('a failed final cleanup leaves a recoverable journal, not a broken document record', async () => {
  const f = fixture()
  const unlink = fs.unlinkSync
  try {
    const doc = f.add('cleanup.pdf')
    fs.unlinkSync = (file) => {
      if (String(file).includes('.archiva-delete-')) throw new Error('file is locked')
      return unlink(file)
    }
    const result = await f.service.deleteSingleFile(doc)
    assert.equal(result.success, true)
    assert.match(result.warning, /prochain démarrage/)
    assert.equal(f.db.prepare('SELECT id FROM documents WHERE id = ?').get(doc.id), undefined)
    assert.equal(f.db.prepare('SELECT * FROM document_deletions').all().length, 1)
    fs.unlinkSync = unlink
    new f.Service()
    assert.equal(f.db.prepare('SELECT * FROM document_deletions').all().length, 0)
    assert.deepEqual(f.stagedFiles(), [])
  } finally {
    fs.unlinkSync = unlink
    f.close()
  }
})

test('refuses deletion during a storage migration', async () => {
  const f = fixture()
  try {
    const doc = f.add('busy.pdf')
    f.dbService.migrationInProgress = true
    assert.equal((await f.service.deleteSingleFile(doc)).success, false)
    assert.equal(fs.existsSync(doc.path), true)
    assert.equal(f.dbService.mutations, 0)
  } finally {
    f.close()
  }
})
