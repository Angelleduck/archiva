import { IPC_CHANNELS } from '../../shared/ipc-channels'
import type FolderService from '../services/folder/folder.service'
import { ipcMain } from 'electron'

import type {
  FolderMutationResult,
  FolderDocumentsResult,
  FolderListResult,
  FolderResult,
  LibraryFolder
} from '../../shared/folders'

export function registerFolderIpc(
  folderService: FolderService,
  handle: typeof ipcMain.handle
): void {
  handle(IPC_CHANNELS.folder.create, async (_event, name): Promise<FolderMutationResult> => {
    return folderService.createFolder(name)
  })
  handle(
    IPC_CHANNELS.folder.createSubfolder,
    async (_event, parentId, name): Promise<FolderMutationResult> => {
      return folderService.createSubfolder(parentId, name)
    }
  )

  handle(
    IPC_CHANNELS.folder.getRootFolders,
    async (_event, page: number, text: string): Promise<FolderListResult> => {
      return folderService.getRootFolders(page, text)
    }
  )
  handle(IPC_CHANNELS.folder.get, async (_event, id: string): Promise<FolderResult> => {
    return folderService.getFolder(id)
  })
  handle(
    IPC_CHANNELS.folder.getSubfolders,
    async (_event, id: string, page: number, text: string): Promise<FolderListResult> => {
      return folderService.getSubfolders(id, page, text)
    }
  )
  handle(
    IPC_CHANNELS.folder.getDocuments,
    async (_event, id: string, page: number, text: string): Promise<FolderDocumentsResult> => {
      return folderService.getFolderDocuments(id, page, text)
    }
  )
  handle(
    IPC_CHANNELS.folder.delete,
    async (_event, data: LibraryFolder): Promise<FolderMutationResult> => {
      return folderService.deleteFolder(data)
    }
  )
  handle(
    IPC_CHANNELS.folder.addDocument,
    async (_event, folderId: number, documentId: number): Promise<FolderMutationResult> => {
      return folderService.addDocument(folderId, documentId)
    }
  )
  handle(
    IPC_CHANNELS.folder.removeDocument,
    async (_event, folderId: number, documentId: number): Promise<FolderMutationResult> => {
      return folderService.removeDocument(folderId, documentId)
    }
  )

  handle(IPC_CHANNELS.folder.renameFolder, async (_event, folder: LibraryFolder, title: string) => {
    return folderService.renameFolder(folder, title)
  })

  handle(IPC_CHANNELS.folder.getFolderCount, async (_event, text: string) => {
    return folderService.getAllFolderCount(text)
  })
  handle(
    IPC_CHANNELS.folder.getSubfolderCount,
    async (_event, parentFolderId: number, text: string) => {
      return folderService.getAllSubFolderCount(parentFolderId, text)
    }
  )
  handle(
    IPC_CHANNELS.folder.getDocumentsNotInFolder,
    async (_event, folderId: number, page: number, text: string) => {
      return folderService.getDocumentsNotInFolder(folderId, page, text)
    }
  )
  handle(
    IPC_CHANNELS.folder.countDocumentsNotInFolder,
    async (_event, id: number, text: string) => {
      return folderService.countDocumentsNotInFolder(id, text)
    }
  )
}
