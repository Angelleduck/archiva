import { loadTypeScript } from './helpers/load-typescript.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'

test('folder documents are filtered and paginated in the database', () => {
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
    const { default: Service } = loadTypeScript('src/main/services/folder/folder.service.ts', {
      '../../db/database': { getInstance: () => ({ db }) }
    })
    const service = new Service()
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
