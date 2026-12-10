import {
  DOCUMENT_PAGE_SIZE,
  ROOT_FOLDER_PAGE_SIZE,
  SUBFOLDER_PAGE_SIZE
} from '../../../shared/pagination'
import DatabaseService from '../../db/database'
import type {
  FolderMutationResult,
  LibraryFolder,
  LibraryDocument,
  AvailableDocumentsResult,
  FolderCountResult,
  FolderDocumentsResult,
  FolderListResult,
  FolderResult
} from '../../../shared/folders'

class FolderService {
  private dbService: DatabaseService

  constructor() {
    this.dbService = DatabaseService.getInstance()
  }

  createFolder(name: string): FolderMutationResult {
    try {
      const stmt = this.dbService.db.prepare(`
        INSERT INTO folders(name)
        VALUES(?)
      `)
      stmt.run(name)
      return { success: true }
    } catch {
      return { success: false }
    }
  }

  createSubfolder(parentId: number, name: string): FolderMutationResult {
    try {
      const stmt = this.dbService.db.prepare(`
        INSERT INTO folders(parent_id,name)
        VALUES(?,?)
      `)
      stmt.run(parentId, name)
      return { success: true }
    } catch {
      return { success: false }
    }
  }

  getRootFolders(requestedPage: number, text: string): FolderListResult {
    const page = Math.max(1, requestedPage)
    const offset = ROOT_FOLDER_PAGE_SIZE * (page - 1)
    try {
      let query = `
        SELECT
          id,
          name,
          created_at
        FROM folders
        WHERE parent_id IS NULL
      `
      const params: (number | string)[] = []
      if (text && text.trim() !== '') {
        query += ` AND name like ?`
        params.push(`%${text}%`)
      }
      query += ` ORDER BY id DESC LIMIT ${ROOT_FOLDER_PAGE_SIZE} OFFSET ?`
      params.push(offset)
      const stmt = this.dbService.db.prepare<(number | string)[], LibraryFolder>(query)
      const rows = stmt.all(...params)
      return { success: true, data: rows }
    } catch {
      return { success: false }
    }
  }

  getFolder(id: string): FolderResult {
    try {
      const stmt = this.dbService.db.prepare<string, LibraryFolder>(`
        SELECT
          id,
          name,
          created_at
        FROM folders
        WHERE id = ?;
      `)
      const row = stmt.get(id)
      return { success: true, data: row }
    } catch {
      return { success: false }
    }
  }

  getSubfolders(id: string, requestedPage = 1, text: string): FolderListResult {
    const page = Math.max(1, requestedPage)
    const offset = SUBFOLDER_PAGE_SIZE * (page - 1)

    try {
      let query = `
      SELECT
        id,
        name,
        created_at
      FROM folders
      WHERE parent_id = ?
     `
      const params: (string | number)[] = [id]

      if (text.trim() !== '') {
        query += ` AND name LIKE ?`
        params.push(`%${text}%`)
      }

      query += `
      ORDER BY created_at DESC, id DESC
      LIMIT ${SUBFOLDER_PAGE_SIZE} OFFSET ?
      `
      params.push(offset)
      const stmt = this.dbService.db.prepare<(string | number)[], LibraryFolder>(query)
      const rows = stmt.all(...params)

      return { success: true, data: rows }
    } catch {
      return { success: false }
    }
  }

  getFolderDocuments(id: string, page = 1, text = ''): FolderDocumentsResult {
    try {
      const search = `%${text}%`
      const total = this.dbService.db
        .prepare(
          `
        SELECT COUNT(*) AS total FROM document_folders df
        JOIN documents d ON d.id = df.document_id
        WHERE df.folder_id = ? AND d.filename LIKE ?
      `
        )
        .get(id, search) as { total: number }
      const stmt = this.dbService.db.prepare<unknown[], LibraryDocument>(`
        SELECT
          d.id,
          d.filename,
          d.path,
          d.created_at,
          d.size
        FROM documents d
        INNER JOIN document_folders df
          ON d.id = df.document_id
        WHERE df.folder_id = ? AND d.filename LIKE ?
        ORDER BY d.id DESC LIMIT ${DOCUMENT_PAGE_SIZE} OFFSET ?;
      `)
      const rows = stmt.all(id, search, DOCUMENT_PAGE_SIZE * (Math.max(1, page) - 1))
      return { success: true, data: rows, total: total.total }
    } catch {
      return { success: false }
    }
  }

  getDocumentsNotInFolder(
    folderId: number,
    requestedPage: number,
    text: string
  ): AvailableDocumentsResult {
    try {
      const page = Math.max(1, requestedPage)
      const offset = DOCUMENT_PAGE_SIZE * (page - 1)

      let query = `
        SELECT d.*
         FROM documents d
         LEFT JOIN document_folders df
          ON d.id = df.document_id
          AND df.folder_id = ?
        WHERE df.document_id IS NULL
      `
      const params: (string | number)[] = [folderId]

      if (text && text.trim() !== '') {
        query += ` AND d.filename like ?`
        params.push(`%${text}%`)
      }

      query += ` ORDER BY d.id DESC LIMIT ${DOCUMENT_PAGE_SIZE} OFFSET ?`
      params.push(offset)
      const stmt = this.dbService.db.prepare<(number | string)[], LibraryDocument>(query)
      const rows = stmt.all(...params)
      return { success: true, data: rows }
    } catch {
      return { success: false }
    }
  }

  deleteFolder(data: LibraryFolder): FolderMutationResult {
    try {
      const stmt = this.dbService.db.prepare(`
        DELETE FROM folders
        WHERE id = ?
      `)
      stmt.run(data.id)
      return { success: true }
    } catch {
      return { success: false }
    }
  }
  renameFolder(folder: LibraryFolder, title: string): FolderMutationResult {
    try {
      const stmt = this.dbService.db.prepare(`
        UPDATE folders
        SET name = ?
        WHERE id = ? ;
      `)
      stmt.run(title, folder.id)
      return { success: true }
    } catch {
      return { success: false }
    }
  }

  addDocument(folderId: number, documentId: number): FolderMutationResult {
    try {
      const stmt = this.dbService.db.prepare(`
        INSERT INTO document_folders(folder_id,document_id)
        VALUES(?,?)
      `)
      stmt.run(folderId, documentId)

      return { success: true }
    } catch {
      return { success: false }
    }
  }

  removeDocument(folderId: number, documentId: number): FolderMutationResult {
    try {
      const stmt = this.dbService.db.prepare(`
        DELETE FROM document_folders
        WHERE folder_id=? AND document_id=?
      `)
      stmt.run(folderId, documentId)
      return { success: true }
    } catch {
      return { success: false }
    }
  }

  getAllFolderCount(searchText: string): FolderCountResult {
    try {
      let query = `
        SELECT count(*) as total_folder FROM folders
        WHERE parent_id IS NULL
        `
      const params: string[] = []
      if (searchText && searchText.trim() !== '') {
        query += ` And name LIKE ?`
        params.push(`%${searchText}%`)
      }

      const stmt = this.dbService.db.prepare(query)
      const data = stmt.get(...params) as { total_folder: number }

      return { success: true, data: data.total_folder }
    } catch {
      return { success: false }
    }
  }

  getAllSubFolderCount(parentFolderId: number, text: string): FolderCountResult {
    try {
      let query = `
      SELECT COUNT(*) as total_folder
      FROM folders
      WHERE parent_id = ?
      `
      const params: (number | string)[] = [parentFolderId]
      if (text && text.trim() !== '') {
        query += ` AND name LIKE ?`
        params.push(`%${text}%`)
      }
      const stmtFolder = this.dbService.db.prepare(query)
      const data = stmtFolder.get(...params) as {
        total_folder: number
      }

      return { success: true, data: data.total_folder }
    } catch {
      return { success: false }
    }
  }

  countDocumentsNotInFolder(id: number, text: string): FolderCountResult {
    try {
      let query = `
      SELECT COUNT(d.id) AS total_document
      FROM documents d
      LEFT JOIN document_folders df
      ON d.id = df.document_id
      AND df.folder_id = ?
      WHERE df.document_id IS NULL
     `
      const params: (number | string)[] = [id]
      if (text && text.trim() !== '') {
        query += ` AND filename LIKE ?`
        params.push(`%${text}%`)
      }
      const stmt = this.dbService.db.prepare(query)
      const data = stmt.get(...params) as { total_document: number }
      return { success: true, data: data.total_document }
    } catch {
      return { success: false }
    }
  }
}

export default FolderService
