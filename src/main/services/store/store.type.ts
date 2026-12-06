type getStoreDataType = { success: true; data: string; warning?: string } | { success: false }
type updatePathType =
  { success: true; path: string; warning?: string } | { success: false; message: string } | null

export type { getStoreDataType, updatePathType }
