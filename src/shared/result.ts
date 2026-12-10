export type OperationResult = { success: boolean; message?: string }

export type DataResult<T> = { success: true; data: T } | { success: false; message?: string }
