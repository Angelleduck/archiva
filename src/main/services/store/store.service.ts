import { dialog } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import DatabaseService from '../../db/database'
import store from '../../store/store'
import type { getStoreDataType, updatePathType } from './store.type'

type StoredDocument = { id: number; filename: string; path: string }

async function checksum(file: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

function samePath(first: string, second: string): boolean {
  const a = path.resolve(first)
  const b = path.resolve(second)
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
}

class StoreService {
  private dbService = DatabaseService.getInstance()

  getData(): getStoreDataType {
    try {
      const pending = this.dbService.db
        .prepare('SELECT target FROM storage_migration WHERE id = 1')
        .get() as { target: string } | undefined
      return {
        success: true,
        data: this.dbService.documentsDir,
        ...(pending && {
          warning: `Un déplacement vers ${pending.target} a été interrompu. Vos documents sont toujours accessibles à leur emplacement actuel. Relancez le déplacement vers ce dossier pour le terminer.`
        })
      }
    } catch {
      return { success: false }
    }
  }

  async updatePath(): Promise<updatePathType> {
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        title: 'Choose where to store your documents',
        buttonLabel: 'Select Folder'
      })

      if (canceled || filePaths.length === 0) {
        return null
      }
      return await this.moveDocuments(filePaths[0])
    } catch (error) {
      return { success: false, message: `Impossible de choisir le dossier : ${String(error)}` }
    }
  }

  async moveDocuments(target: string): Promise<Exclude<updatePathType, null>> {
    const dbService = this.dbService
    const db = dbService.db
    if (!dbService.beginMigration()) {
      return { success: false, message: 'Une opération sur les documents est en cours. Réessayez.' }
    }

    let stage: string | undefined
    let committed = false
    let hadPending = false
    let pendingRecorded = false
    let promotionAttempted = false
    const stagedFiles: string[] = []
    const promotedFiles: string[] = []
    try {
      const destination = await fs.promises.realpath(target)
      const current = dbService.documentsDir
      const pending = db.prepare('SELECT target FROM storage_migration WHERE id = 1').get() as
        { target: string } | undefined
      hadPending = !!pending
      if (pending && !samePath(pending.target, destination)) {
        return {
          success: false,
          message: `Un déplacement vers ${pending.target} a été interrompu. Terminez-le avant de choisir un autre dossier.`
        }
      }
      if (samePath(current, destination)) {
        return { success: true, path: current }
      }
      const documents = db
        .prepare('SELECT id, filename, path FROM documents')
        .all() as StoredDocument[]

      // Check everything before creating files in the destination. Never
      // replace a file that was already there.
      const existing = new Set<string>()
      for (const document of documents) {
        if (
          !document.filename ||
          document.filename === '.' ||
          document.filename === '..' ||
          path.basename(document.filename) !== document.filename ||
          document.filename.includes('/') ||
          document.filename.includes('\\')
        ) {
          throw new Error(`Nom de fichier invalide : ${document.filename}`)
        }
        const key =
          process.platform === 'win32' ? document.filename.toLowerCase() : document.filename
        if (existing.has(key)) throw new Error(`Noms de fichiers en conflit : ${document.filename}`)
        existing.add(key)
        const source = await fs.promises.stat(document.path)
        if (!source.isFile()) throw new Error(`Document introuvable : ${document.filename}`)
        const destinationFile = path.join(destination, document.filename)
        if (
          await fs.promises.stat(destinationFile).then(
            () => true,
            () => false
          )
        ) {
          if (!pending || (await checksum(document.path)) !== (await checksum(destinationFile))) {
            throw new Error(`Un fichier existe déjà dans le nouveau dossier : ${document.filename}`)
          }
        }
      }

      // A durable marker lets Settings explain an interrupted migration after
      // a crash. The source paths remain authoritative until the final commit.
      db.prepare('INSERT OR REPLACE INTO storage_migration (id, target) VALUES (1, ?)').run(
        destination
      )
      pendingRecorded = true
      stage = await fs.promises.mkdtemp(path.join(destination, '.archiva-migration-'))
      for (const document of documents) {
        const temporary = path.join(stage, document.filename)
        stagedFiles.push(temporary)
        await fs.promises.copyFile(document.path, temporary, fs.constants.COPYFILE_EXCL)
        if ((await checksum(document.path)) !== (await checksum(temporary))) {
          throw new Error(`La copie de ${document.filename} n'a pas pu être vérifiée.`)
        }
      }

      for (const document of documents) {
        const destinationFile = path.join(destination, document.filename)
        if (
          await fs.promises.stat(destinationFile).then(
            () => true,
            () => false
          )
        ) {
          // Only reuse an identical file when resuming an interrupted move.
          if (!pending || (await checksum(document.path)) !== (await checksum(destinationFile))) {
            throw new Error(`Un fichier existe déjà dans le nouveau dossier : ${document.filename}`)
          }
          continue
        }
        promotionAttempted = true
        await fs.promises.copyFile(
          path.join(stage, document.filename),
          destinationFile,
          fs.constants.COPYFILE_EXCL
        )
        promotedFiles.push(destinationFile)
        if (
          (await checksum(path.join(stage, document.filename))) !==
          (await checksum(destinationFile))
        ) {
          throw new Error(`La copie de ${document.filename} n'a pas pu être vérifiée.`)
        }
      }

      const commit = db.transaction(() => {
        const update = db.prepare('UPDATE documents SET path = ? WHERE id = ? AND path = ?')
        for (const document of documents) {
          const result = update.run(
            path.join(destination, document.filename),
            document.id,
            document.path
          )
          if (result.changes !== 1)
            throw new Error('Les documents ont changé pendant le déplacement.')
        }
        db.prepare('INSERT OR REPLACE INTO storage_location (id, path) VALUES (1, ?)').run(
          destination
        )
        db.prepare('DELETE FROM storage_migration WHERE id = 1').run()
      })
      commit()
      committed = true
      dbService.documentsDir = destination

      const warnings: string[] = []
      try {
        store.set('path', destination)
      } catch {
        // The database remains authoritative, including after a restart.
        warnings.push("Le réglage n'a pas pu être enregistré, mais les documents ont été déplacés.")
      }
      for (const document of documents) {
        if (samePath(document.path, path.join(destination, document.filename))) continue
        try {
          // Do not remove an original that was changed externally during copying.
          if (
            (await checksum(document.path)) ===
            (await checksum(path.join(destination, document.filename)))
          ) {
            await fs.promises.unlink(document.path)
          } else {
            warnings.push(`${document.filename} : l'original a été modifié et a été conservé.`)
          }
        } catch {
          warnings.push(`${document.filename} : l'ancienne copie n'a pas pu être supprimée.`)
        }
      }
      return {
        success: true,
        path: destination,
        ...(warnings.length && { warning: warnings.join('\n') })
      }
    } catch (error) {
      if (!committed) {
        let cleanupFailed = false
        for (const file of promotedFiles) {
          try {
            if (
              !stage ||
              (await checksum(file)) !== (await checksum(path.join(stage, path.basename(file))))
            ) {
              cleanupFailed = true
              continue
            }
            await fs.promises.unlink(file)
          } catch {
            cleanupFailed = true
          }
        }
        if (pendingRecorded && !hadPending && !promotionAttempted && !cleanupFailed) {
          try {
            db.prepare('DELETE FROM storage_migration WHERE id = 1').run()
          } catch {
            // Keep the marker; the originals and their database rows are intact.
          }
        }
      }
      return { success: false, message: `Déplacement annulé : ${String(error)}` }
    } finally {
      for (const file of stagedFiles) {
        await fs.promises.unlink(file).catch(() => {})
      }
      if (stage) await fs.promises.rmdir(stage).catch(() => {})
      dbService.migrationInProgress = false
    }
  }
}

export default StoreService
