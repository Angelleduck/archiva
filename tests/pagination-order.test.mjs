/* eslint-disable @typescript-eslint/explicit-function-return-type */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function loadService(relativePath, db) {
  const filename = path.join(root, relativePath)
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    }
  }).outputText
  const compiled = new Module(filename)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(path.dirname(filename))
  const normalRequire = compiled.require.bind(compiled)
  compiled.require = (id) =>
    id === '../../db/database' ? { getInstance: () => ({ db }) } : normalRequire(id)
  compiled._compile(source, filename)
  return new compiled.exports.default()
}

function fixture() {
  const db = new DatabaseSync(':memory:')
  db.exec(`
    CREATE TABLE documents (
      id INTEGER PRIMARY KEY, filename TEXT, path TEXT, size INTEGER, created_at TEXT
    );
    CREATE TABLE document_deletions (
      document_id INTEGER PRIMARY KEY, original_path TEXT, staged_path TEXT
    );
    CREATE TABLE folders (
      id INTEGER PRIMARY KEY, name TEXT, parent_id INTEGER, created_at TEXT
    );
    CREATE TABLE document_folders (folder_id INTEGER, document_id INTEGER);
  `)
  for (let id = 1; id <= 42; id++) {
    db.prepare('INSERT INTO documents (id, filename) VALUES (?, ?)').run(id, `report-${id}.pdf`)
  }
  for (let id = 1; id <= 20; id++) {
    db.prepare('INSERT INTO folders (id, name, created_at) VALUES (?, ?, ?)').run(
      id,
      `Root ${id}`,
      '2026-01-01'
    )
  }
  for (let id = 21; id <= 34; id++) {
    db.prepare('INSERT INTO folders (id, name, parent_id, created_at) VALUES (?, ?, 1, ?)').run(
      id,
      `Child ${id}`,
      '2026-01-01'
    )
  }
  db.prepare('INSERT INTO folders (id, name, parent_id, created_at) VALUES (35, ?, 1, ?)').run(
    'Older child',
    '2025-01-01'
  )
  db.prepare('INSERT INTO document_folders (folder_id, document_id) VALUES (1, 1), (1, 2)').run()
  return {
    db,
    documents: loadService('src/main/services/document/document.service.ts', db),
    folders: loadService('src/main/services/folder/folder.service.ts', db)
  }
}

test('all documents use descending ID order across pages and searches', () => {
  const { db, documents } = fixture()
  try {
    assert.deepEqual(
      documents.getAll(1, '').data.map(({ id }) => id),
      Array.from({ length: 20 }, (_, index) => 42 - index)
    )
    assert.deepEqual(
      documents.getAll(2, '').data.map(({ id }) => id),
      Array.from({ length: 20 }, (_, index) => 22 - index)
    )
    assert.deepEqual(
      documents.getAll(1, 'report-2').data.map(({ id }) => id),
      [29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 2]
    )
  } finally {
    db.close()
  }
})

test('root folders, subfolders, and available documents have deterministic page order', () => {
  const { db, folders } = fixture()
  try {
    assert.deepEqual(
      folders.getRootFolders(1, 'Root').data.map(({ id }) => id),
      Array.from({ length: 16 }, (_, index) => 20 - index)
    )
    assert.deepEqual(
      folders.getRootFolders(2, 'Root').data.map(({ id }) => id),
      [4, 3, 2, 1]
    )
    assert.deepEqual(
      folders.getSubfolders('1', 1, '').data.map(({ id }) => id),
      Array.from({ length: 11 }, (_, index) => 34 - index)
    )
    assert.deepEqual(
      folders.getSubfolders('1', 2, '').data.map(({ id }) => id),
      [23, 22, 21, 35]
    )
    assert.deepEqual(
      folders.getDocumentsNotInFoler(1, 2, '').data.map(({ id }) => id),
      Array.from({ length: 20 }, (_, index) => 22 - index)
    )
  } finally {
    db.close()
  }
})
