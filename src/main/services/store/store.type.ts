type GetStoreDataType = { success: true; data: string; warning?: string } | { success: false }
type UpdatePathType =
  { success: true; path: string; warning?: string } | { success: false; message: string } | null

export type { GetStoreDataType, UpdatePathType }
