import type FolderService from '../services/folder/folder.service'
import { ipcMain } from 'electron'

import type {
  CreateFolderType,
  DeleteFolderType,
  GetFolderDocumentsType,
  GetFoldersType,
  GetFolderType,
  AddDocumentType,
  RemoveDocumentType,
  CreateSubfolderType,
  Folder
} from '../services/folder/folder.type'

export function registerFolderIpc(
  folderService: FolderService,
  handle: typeof ipcMain.handle
): void {
  handle('folder:create', async (_event, name): Promise<CreateFolderType> => {
    return folderService.createFolder(name)
  })
  handle(
    'folder:create-subfolder',
    async (_event, parentId, name): Promise<CreateSubfolderType> => {
      return folderService.createSubfolder(parentId, name)
    }
  )

  handle(
    'folder:get-rootFolders',
    async (_event, page: number, text: string): Promise<GetFoldersType> => {
      return folderService.getRootFolders(page, text)
    }
  )
  handle('folder:get', async (_event, id: string): Promise<GetFolderType> => {
    return folderService.getFolder(id)
  })
  handle(
    'folder:getSubfolders',
    async (_event, id: string, page: number, text: string): Promise<GetFoldersType> => {
      return folderService.getSubfolders(id, page, text)
    }
  )
  handle(
    'folder:get-document',
    async (_event, id: string, page: number, text: string): Promise<GetFolderDocumentsType> => {
      return folderService.getFolderDocuments(id, page, text)
    }
  )
  handle('folder:delete', async (_event, data: Folder): Promise<DeleteFolderType> => {
    return folderService.deleteFolder(data)
  })
  handle(
    'folder:add-document',
    async (_event, folderId: number, documentId: number): Promise<AddDocumentType> => {
      return folderService.addDocument(folderId, documentId)
    }
  )
  handle(
    'folder:remove-document',
    async (_event, folderId: number, documentId: number): Promise<RemoveDocumentType> => {
      return folderService.removeDocument(folderId, documentId)
    }
  )

  handle('folder:edit-title', async (_event, folder: Folder, title: string) => {
    return folderService.editFolderTitle(folder, title)
  })

  handle('folder:count-all', async (_event, text: string) => {
    return folderService.getAllFolderCount(text)
  })
  handle('folder:subfolder-CountAll', async (_event, parentFolderId: number, text: string) => {
    return folderService.getAllSubFolderCount(parentFolderId, text)
  })
  handle(
    'folder:get-documentNotInFolder',
    async (_event, id: number, arg: number, text: string) => {
      return folderService.getDocumentsNotInFoler(id, arg, text)
    }
  )
  handle('folder:countDocumentNotInFolder', async (_event, id: number, text: string) => {
    return folderService.countDocumentsNotInFoler(id, text)
  })
}
