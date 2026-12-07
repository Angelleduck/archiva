import type { AppApi } from './api.type'

declare global {
  interface Window {
    api: AppApi
  }
}
