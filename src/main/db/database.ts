import { app } from 'electron'
import path from 'node:path'
import Database, { type Database as dbType } from 'better-sqlite3'
import fs from 'node:fs'
import store from '../store/store'

class DatabaseService {
  private static instance: DatabaseService
  db: dbType
  documentsDir: string
  migrationInProgress = false
  private activeMutations = 0

  constructor() {
    const userDataPath = path.join(app.getPath('userData'), 'file-data')
    const dbPath = path.join(userDataPath, 'database.db')

    const defaultDocumentPath = path.join(userDataPath, 'document')
    const storedPath = store.get('path') as string

    const documentPath = storedPath || defaultDocumentPath

    // Keep database metadata separate from the user-selected PDF directory.
    if (!fs.existsSync(userDataPath)) {
      fs.mkdirSync(userDataPath, { recursive: true })
    }

    this.db = new Database(dbPath)
    // Enforce document and folder associations.
    this.db.pragma('foreign_keys = ON')
    this.db.pragma('journal_mode = WAL')
    this.initializeSchema()
    // The database is authoritative if the process stopped between committing a
    // migration and updating the separate preferences file.
    const saved = this.db.prepare('SELECT path FROM storage_location WHERE id = 1').get() as
      { path: string } | undefined
    this.documentsDir = saved?.path || documentPath
    fs.mkdirSync(this.documentsDir, { recursive: true })
  }
  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService()
    }
    return DatabaseService.instance
  }
  beginMutation(): boolean {
    if (this.migrationInProgress) return false
    this.activeMutations++
    return true
  }
  endMutation(): void {
    this.activeMutations--
  }
  beginMigration(): boolean {
    if (this.migrationInProgress || this.activeMutations > 0) return false
    this.migrationInProgress = true
    return true
  }
  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS document_deletions (
        document_id INTEGER PRIMARY KEY,
        original_path TEXT NOT NULL,
        staged_path TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS storage_location (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        path TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS storage_migration (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        target TEXT NOT NULL
      );
    `)
    this.db.exec(
      `CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL UNIQUE,
        path TEXT NOT NULL,
        size INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`
    )

    this.db.exec(`
    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      parent_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (parent_id)
      REFERENCES folders(id)
      ON DELETE CASCADE
    );
  `)

    this.db.exec(`
    CREATE TABLE IF NOT EXISTS document_folders (
     document_id INTEGER NOT NULL,
     folder_id INTEGER NOT NULL,
     created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

     PRIMARY KEY (document_id, folder_id),

     FOREIGN KEY (document_id)
     REFERENCES documents(id)
     ON DELETE CASCADE,

     FOREIGN KEY (folder_id)
     REFERENCES folders(id)
     ON DELETE CASCADE
    );
  `)
    console.log('db initialized!')
  }
}

export default DatabaseService
