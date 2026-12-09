/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sourceFile = path.resolve(__dirname, '../src/main/services/store/store.service.ts')
const source = ts.transpileModule(fs.readFileSync(sourceFile, 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true
  }
}).outputText

function createService(db, preferences, documentsDir) {
  const dbService = {
    db,
    documentsDir,
    migrationInProgress: false,
    activeMutations: 0,
    beginMigration() {
      if (this.migrationInProgress || this.activeMutations) return false
      this.migrationInProgress = true
      return true
    }
  }
  const compiled = new Module(sourceFile)
  compiled.filename = sourceFile
  compiled.paths = Module._nodeModulePaths(path.dirname(sourceFile))
  const normalRequire = compiled.require.bind(compiled)
  compiled.require = (id) => {
    if (id === '../../db/database') return { getInstance: () => dbService }
    if (id === '../../store/store') return preferences
    if (id === 'electron') return { dialog: {} }
    return normalRequire(id)
  }
  compiled._compile(source, sourceFile)
  return { service: new compiled.exports.default(), dbService }
}

function fixture() {
  const base = fs.mkdtempSync(
    path.join(process.env.LOCALAPPDATA || process.cwd(), 'Temp', 'opencode', 'archiva-test-')
  )
  const original = path.join(base, 'old')
  const target = path.join(base, 'new')
  fs.mkdirSync(original)
  fs.mkdirSync(target)
  const db = new DatabaseSync(':memory:')
  db.exec(`
    CREATE TABLE documents (id INTEGER PRIMARY KEY, filename TEXT, path TEXT);
    CREATE TABLE storage_location (id INTEGER PRIMARY KEY, path TEXT NOT NULL);
    CREATE TABLE storage_migration (id INTEGER PRIMARY KEY, target TEXT NOT NULL);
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
  const preferences = {
    path: original,
    set(_key, value) {
      this.path = value
    }
  }
  const { service, dbService } = createService(db, preferences, original)
  return {
    original,
    target,
    db,
    preferences,
    service,
    dbService,
    add(name, contents) {
      const file = path.join(original, name)
      fs.writeFileSync(file, contents)
      db.prepare('INSERT INTO documents (filename, path) VALUES (?, ?)').run(name, file)
    },
    close() {
      db.close()
      fs.rmSync(base, { recursive: true, force: true })
    }
  }
}

test('moves documents and switches the active directory without a restart', async () => {
  const f = fixture()
  try {
    f.add('a.pdf', 'first')
    f.add('b.pdf', 'second')
    const result = await f.service.moveDocuments(f.target)
    assert.equal(result.success, true, JSON.stringify(result))
    assert.equal(f.dbService.documentsDir, f.target)
    assert.equal(f.preferences.path, f.target)
    for (const name of ['a.pdf', 'b.pdf']) {
      assert.equal(fs.existsSync(path.join(f.original, name)), false)
      assert.equal(
        f.db.prepare('SELECT path FROM documents WHERE filename = ?').get(name).path,
        path.join(f.target, name)
      )
    }
    assert.equal(f.db.prepare('SELECT path FROM storage_location').get().path, f.target)
  } finally {
    f.close()
  }
})

test('refuses collisions without modifying the originals or database', async () => {
  const f = fixture()
  try {
    f.add('a.pdf', 'original')
    fs.writeFileSync(path.join(f.target, 'a.pdf'), 'other data')
    const result = await f.service.moveDocuments(f.target)
    assert.equal(result.success, false)
    assert.equal(fs.readFileSync(path.join(f.target, 'a.pdf'), 'utf8'), 'other data')
    assert.equal(fs.readFileSync(path.join(f.original, 'a.pdf'), 'utf8'), 'original')
    assert.equal(
      f.db.prepare('SELECT path FROM documents').get().path,
      path.join(f.original, 'a.pdf')
    )
    assert.equal(f.dbService.migrationInProgress, false)
  } finally {
    f.close()
  }
})

test('refuses missing source files without changing the location', async () => {
  const f = fixture()
  try {
    f.add('missing.pdf', 'content')
    fs.unlinkSync(path.join(f.original, 'missing.pdf'))
    assert.equal((await f.service.moveDocuments(f.target)).success, false)
    assert.equal(f.dbService.documentsDir, f.original)
    assert.equal(f.preferences.path, f.original)
  } finally {
    f.close()
  }
})

test('can choose a new destination after an interrupted copy left a partial file', async () => {
  const f = fixture()
  try {
    f.add('a.pdf', 'complete source')
    fs.writeFileSync(path.join(f.target, 'a.pdf'), 'partial')
    f.db.prepare('INSERT INTO storage_migration (id, target) VALUES (1, ?)').run(f.target)
    assert.equal((await f.service.moveDocuments(f.target)).success, false)
    const alternate = path.join(path.dirname(f.target), 'alternate')
    fs.mkdirSync(alternate)
    const result = await f.service.moveDocuments(alternate)
    assert.equal(result.success, true, JSON.stringify(result))
    assert.match(result.warning, /ancien dossier/)
    assert.equal(fs.readFileSync(path.join(f.target, 'a.pdf'), 'utf8'), 'partial')
    assert.equal(fs.readFileSync(path.join(alternate, 'a.pdf'), 'utf8'), 'complete source')
    assert.equal(f.db.prepare('SELECT COUNT(*) AS count FROM storage_migration').get().count, 0)
  } finally {
    f.close()
  }
})

test('resumes a verified copy left by an interrupted migration', async () => {
  const f = fixture()
  try {
    f.add('a.pdf', 'content')
    fs.copyFileSync(path.join(f.original, 'a.pdf'), path.join(f.target, 'a.pdf'))
    f.db.prepare('INSERT INTO storage_migration (id, target) VALUES (1, ?)').run(f.target)
    const result = await f.service.moveDocuments(f.target)
    assert.equal(result.success, true, JSON.stringify(result))
    assert.equal(f.db.prepare('SELECT target FROM storage_migration').get(), undefined)
    assert.equal(f.dbService.documentsDir, f.target)
  } finally {
    f.close()
  }
})

test('keeps originals and supports retry when the database commit fails', async () => {
  const f = fixture()
  try {
    f.add('a.pdf', 'content')
    const transaction = f.db.transaction
    f.db.transaction = () => () => {
      throw new Error('commit failed')
    }
    const failed = await f.service.moveDocuments(f.target)
    assert.equal(failed.success, false)
    assert.equal(fs.readFileSync(path.join(f.original, 'a.pdf'), 'utf8'), 'content')
    assert.equal(fs.existsSync(path.join(f.target, 'a.pdf')), false)
    assert.equal(f.dbService.documentsDir, f.original)
    assert.match(f.service.getData().warning, /interrompu/)
    f.db.transaction = transaction
    assert.equal((await f.service.moveDocuments(f.target)).success, true)
  } finally {
    f.close()
  }
})

test('does not start a migration while a document mutation is active', async () => {
  const f = fixture()
  try {
    f.dbService.activeMutations = 1
    const result = await f.service.moveDocuments(f.target)
    assert.equal(result.success, false)
    assert.equal(f.dbService.migrationInProgress, false)
    assert.equal(f.db.prepare('SELECT target FROM storage_migration').get(), undefined)
  } finally {
    f.close()
  }
})
