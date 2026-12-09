import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import DatabaseService from '../../db/database'
import type {
  AddFileProps,
  AddFileType,
  DeleteType,
  Document,
  EditDocumentTitleType,
  GetAllType,
  GetDocumentCountType,
  GetRecentType,
  GetStatsType
} from './document.type'

function pathExists(file: string): boolean {
  try {
    fs.lstatSync(file)
    return true
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false
    throw error
  }
}

async function checksum(file: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

function validPdfName(filename: unknown): filename is string {
  return (
    typeof filename === 'string' &&
    !!filename &&
    filename !== '.' &&
    filename !== '..' &&
    filename === path.basename(filename) &&
    !/[<>:"/\\|?*]/.test(filename) &&
    [...filename].every((character) => character.charCodeAt(0) >= 32) &&
    !/[. ]$/.test(filename) &&
    filename.toLowerCase().endsWith('.pdf') &&
    !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(filename) &&
    Buffer.byteLength(filename) <= 255
  )
}

class DocumentService {
  private dbService: DatabaseService

  constructor() {
    this.dbService = DatabaseService.getInstance()
    for (const warning of this.recoverPendingDeletes()) console.error(warning)
  }

  async addFile(data: AddFileProps): Promise<AddFileType> {
    if (!this.dbService.beginMutation()) return { success: false }
    let stagedPath: string | undefined
    let storedPath: string | undefined
    let ownsDestination = false
    try {
      const { filename, originalPath } = data
      if (!validPdfName(filename) || typeof originalPath !== 'string') {
        return { success: false, fileNotImported: 'Nom de fichier invalide' }
      }
      const source = await fs.promises.stat(originalPath)
      if (!source.isFile()) return { success: false, fileNotImported: filename }
      storedPath = path.join(this.dbService.documentsDir, filename)
      stagedPath = path.join(this.dbService.documentsDir, `.archiva-import-${randomUUID()}`)

      // Stage without blocking the main process; the destination is never replaced.
      await fs.promises.copyFile(originalPath, stagedPath, fs.constants.COPYFILE_EXCL)
      const sourceHash = await checksum(originalPath)
      if (sourceHash !== (await checksum(stagedPath))) {
        return { success: false, fileNotImported: filename }
      }
      await fs.promises.copyFile(stagedPath, storedPath, fs.constants.COPYFILE_EXCL)
      ownsDestination = true
      if (sourceHash !== (await checksum(storedPath))) {
        return { success: false, fileNotImported: filename }
      }
      this.dbService.db
        .prepare('INSERT INTO documents (filename, path, size) VALUES (?, ?, ?)')
        .run(filename, storedPath, source.size)
      ownsDestination = false
      return { success: true }
    } catch {
      return { success: false, fileNotImported: data.filename }
    } finally {
      if (ownsDestination && storedPath) {
        await fs.promises.unlink(storedPath).catch(() => {})
      }
      if (stagedPath) await fs.promises.unlink(stagedPath).catch(() => {})
      this.dbService.endMutation()
    }
  }

  getAll(arg: number, text: string): GetAllType {
    const page = Math.max(1, arg)
    const offset = 20 * (page - 1)

    try {
      let query = `SELECT * FROM documents`
      const params: (string | number)[] = []

      if (text && text.trim() !== '') {
        query += ` WHERE filename LIKE ?`
        params.push(`%${text}%`)
      }

      query += ` ORDER BY id DESC LIMIT 20 OFFSET ?`
      params.push(offset)

      const stmt = this.dbService.db.prepare<(string | number)[], Document>(query)
      const rows = stmt.all(...params)

      return { success: true, data: rows }
    } catch {
      return { success: false }
    }
  }

  getRecent(): GetRecentType {
    try {
      const stmt = this.dbService.db.prepare<[], Document>(`
        SELECT * FROM documents
        ORDER BY id DESC
        LIMIT 5
      `)
      const rows = stmt.all()
      return { success: true, data: rows }
    } catch {
      return { success: false }
    }
  }

  getById(id: number): Document | undefined {
    if (!Number.isSafeInteger(id) || id <= 0) return undefined
    return this.dbService.db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as
      Document | undefined
  }

  private recoverPendingDeletes(): string[] {
    const db = this.dbService.db
    const warnings: string[] = []
    const pending = db
      .prepare('SELECT document_id, original_path, staged_path FROM document_deletions')
      .all() as { document_id: number; original_path: string; staged_path: string }[]

    for (const entry of pending) {
      try {
        const document = db.prepare('SELECT id FROM documents WHERE id = ?').get(entry.document_id)
        if (document) {
          if (pathExists(entry.staged_path)) {
            if (pathExists(entry.original_path)) {
              throw new Error('Both the original and staged files exist')
            }
            fs.renameSync(entry.staged_path, entry.original_path)
          }
        } else if (pathExists(entry.staged_path)) {
          // The database commit succeeded before the app stopped.
          fs.unlinkSync(entry.staged_path)
        }
        db.prepare('DELETE FROM document_deletions WHERE document_id = ?').run(entry.document_id)
      } catch (error) {
        warnings.push(`Récupération de ${entry.original_path} impossible : ${String(error)}`)
      }
    }
    return warnings
  }

  private deleteFiles(documents: Document[]): DeleteType {
    if (!this.dbService.beginMutation()) {
      return { success: false, message: 'Un déplacement des documents est en cours.' }
    }
    const db = this.dbService.db
    let committed = false
    try {
      if (!Array.isArray(documents) || documents.length === 0) {
        return { success: false, message: 'Aucun document sélectionné.' }
      }
      const ids = [...new Set(documents.map((document) => document?.id))]
      if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
        return { success: false, message: 'Sélection de documents invalide.' }
      }
      const select = db.prepare('SELECT id, filename, path FROM documents WHERE id = ?')
      const rows = ids.map(
        (id) => select.get(id) as Pick<Document, 'id' | 'filename' | 'path'> | undefined
      )
      if (rows.some((row) => !row)) {
        return { success: false, message: 'Un document sélectionné est introuvable.' }
      }
      const entries = rows as Pick<Document, 'id' | 'filename' | 'path'>[]
      const staged: { id: number; original: string; temporary: string }[] = []
      let missing = 0

      for (const document of entries) {
        if (db.prepare('SELECT 1 FROM document_deletions WHERE document_id = ?').get(document.id)) {
          return {
            success: false,
            message: `Une suppression précédente de ${document.filename} doit être récupérée.`
          }
        }
        try {
          const stat = fs.lstatSync(document.path)
          if (!stat.isFile()) {
            return {
              success: false,
              message: `${document.filename} n'est pas un fichier régulier.`
            }
          }
          staged.push({
            id: document.id,
            original: document.path,
            temporary: path.join(path.dirname(document.path), `.archiva-delete-${randomUUID()}`)
          })
        } catch (error) {
          if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
            missing++
            continue
          }
          throw error
        }
      }

      // Persist the recovery journal before moving any files. It has no
      // foreign key: it must survive the document row's deletion.
      db.transaction(() => {
        const insert = db.prepare(
          'INSERT INTO document_deletions (document_id, original_path, staged_path) VALUES (?, ?, ?)'
        )
        for (const entry of staged) insert.run(entry.id, entry.original, entry.temporary)
      })()
      for (const entry of staged) fs.renameSync(entry.original, entry.temporary)

      db.transaction(() => {
        const remove = db.prepare('DELETE FROM documents WHERE id = ? AND path = ?')
        for (const document of entries) {
          if (remove.run(document.id, document.path).changes !== 1) {
            throw new Error('La bibliothèque a changé pendant la suppression.')
          }
        }
      })()
      committed = true

      // A failed final cleanup leaves a journal entry for the next launch.
      const warnings = this.recoverPendingDeletes()
      return {
        success: true,
        message: `${entries.length} document(s) supprimé(s) de la bibliothèque.`,
        ...(missing || warnings.length
          ? {
              warning: [
                ...(missing
                  ? [`${missing} fichier(s) déjà absent(s) : références supprimées.`]
                  : []),
                ...(warnings.length
                  ? ['Certaines copies temporaires seront nettoyées au prochain démarrage.']
                  : [])
              ].join(' ')
            }
          : {})
      }
    } catch (error) {
      if (!committed) {
        const warnings = this.recoverPendingDeletes()
        return {
          success: false,
          message: warnings.length
            ? 'Suppression annulée. Certains fichiers doivent être restaurés au prochain démarrage.'
            : `Suppression annulée : ${String(error)}`
        }
      }
      return {
        success: true,
        message: 'Document(s) supprimé(s) de la bibliothèque.',
        warning: 'Le nettoyage des copies temporaires sera réessayé au prochain démarrage.'
      }
    } finally {
      this.dbService.endMutation()
    }
  }

  async delete(data: Document): Promise<DeleteType> {
    return this.deleteFiles([data])
  }

  async deleteMultipleFiles(datas: Document[]): Promise<DeleteType> {
    return this.deleteFiles(datas)
  }

  async deleteSingleFile(data: Document): Promise<DeleteType> {
    return this.deleteFiles([data])
  }

  editDocumentTitle(id: number, title: string): EditDocumentTitleType {
    if (!this.dbService.beginMutation()) {
      return { success: false, message: 'Un déplacement des documents est en cours.' }
    }
    let copiedPath: string | undefined
    let caseOnlyRename: { from: string; to: string } | undefined
    try {
      if (typeof title !== 'string') return { success: false, message: 'Chemin invalide.' }
      const filename = title
      const document = this.dbService.db
        .prepare('SELECT filename, path FROM documents WHERE id = ?')
        .get(id) as { filename: string; path: string } | undefined
      if (!document) return { success: false, message: 'Document introuvable.' }
      const originalPath = document.path
      const directory = path.dirname(originalPath)
      const renamedPath = path.join(directory, filename)
      // Keep the file operation inside its directory even if IPC is called
      // without going through the rename form.
      if (
        path.dirname(renamedPath) !== directory ||
        filename !== path.basename(filename) ||
        filename !== path.win32.basename(filename) ||
        filename.includes(':')
      ) {
        return { success: false, message: 'Le document doit rester dans son dossier.' }
      }
      const isCaseOnlyRename =
        process.platform === 'win32' &&
        originalPath !== renamedPath &&
        originalPath.toLowerCase() === renamedPath.toLowerCase()
      if (!fs.existsSync(originalPath)) {
        return { success: false, message: 'Le fichier PDF est introuvable.' }
      }
      if (!fs.statSync(originalPath).isFile()) {
        return { success: false, message: 'Le chemin du document ne pointe pas vers un fichier.' }
      }
      if (filename === document.filename && originalPath === renamedPath) {
        return { success: true }
      }

      // Keep the source until the database points at a complete new copy.
      // COPYFILE_EXCL prevents replacing another document or an unrelated file.
      if (isCaseOnlyRename) {
        // On a case-insensitive filesystem both spellings refer to the same
        // file; copying over it or deleting the "old" name would be unsafe.
        fs.renameSync(originalPath, renamedPath)
        caseOnlyRename = { from: originalPath, to: renamedPath }
      } else if (originalPath !== renamedPath) {
        fs.copyFileSync(originalPath, renamedPath, fs.constants.COPYFILE_EXCL)
        copiedPath = renamedPath
      }
      const update = this.dbService.db.prepare(`
        UPDATE documents SET filename = ?, path = ?
        WHERE id = ? AND filename = ? AND path = ?
      `)
      const result = update.run(filename, renamedPath, id, document.filename, originalPath)
      if (result.changes !== 1) throw new Error('Le document a changé pendant le renommage.')
      // The database now points at the new file. Never roll it back because
      // deleting the old file fails; that would risk losing the usable copy.
      copiedPath = undefined
      caseOnlyRename = undefined
      if (originalPath !== renamedPath && !isCaseOnlyRename) {
        try {
          fs.unlinkSync(originalPath)
        } catch {
          return {
            success: true,
            message: "Le document a été renommé, mais l'ancien fichier n'a pas pu être supprimé."
          }
        }
      }
      return { success: true }
    } catch (error) {
      if (caseOnlyRename) {
        try {
          fs.renameSync(caseOnlyRename.to, caseOnlyRename.from)
        } catch {
          return {
            success: false,
            message:
              "La base de données n'a pas été modifiée, mais le nom du fichier n'a pas pu être restauré."
          }
        }
      }
      if (copiedPath) {
        try {
          fs.unlinkSync(copiedPath)
        } catch {
          return {
            success: false,
            message: `Le renommage a échoué. Une copie peut rester à cet emplacement : ${copiedPath}`
          }
        }
      }
      if (error instanceof Error && error.message.includes('EEXIST')) {
        return { success: false, message: 'Un fichier portant ce nom existe déjà.' }
      }
      if (
        error instanceof Error &&
        'code' in error &&
        String(error.code).includes('SQLITE_CONSTRAINT')
      ) {
        return { success: false, message: 'Un document portant ce nom existe déjà.' }
      }
      return { success: false, message: 'Impossible de renommer ce document.' }
    } finally {
      this.dbService.endMutation()
    }
  }

  getAllDocumentCount(text?: string): GetDocumentCountType {
    try {
      let query = `SELECT count(*) as total_file FROM documents`
      const params: string[] = []

      if (text && text.trim() !== '') {
        query += ` WHERE filename LIKE ?`
        params.push(`%${text}%`)
      }

      const stmtFile = this.dbService.db.prepare(query)
      const data = stmtFile.get(...params) as { total_file: number }

      return { success: true, data: data.total_file }
    } catch {
      return { success: false }
    }
  }

  getStats(): GetStatsType {
    try {
      const stmtFile = this.dbService.db.prepare(`
        SELECT count(*) as total_file FROM documents;
      `)
      const stmtFolder = this.dbService.db.prepare(`
        SELECT count(*) as total_folder FROM folders;
        `)
      const stmtSize = this.dbService.db.prepare(`
        SELECT COALESCE(sum(size), 0) as total_size FROM documents;
        `)
      const data_file = stmtFile.get() as { total_file: number }
      const data_folder = stmtFolder.get() as { total_folder: number }
      const data_size = stmtSize.get() as { total_size: number }

      const data = {
        total_file: data_file.total_file,
        total_folder: data_folder.total_folder,
        total_size: data_size.total_size
      }

      return { success: true, data }
    } catch {
      return { success: false }
    }
  }
}

export default DocumentService
