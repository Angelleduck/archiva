import { useSyncExternalStore } from 'react'
import { getTheme, setTheme, subscribeTheme, type ThemePreference } from '../lib/theme'

export function useTheme(): {
  theme: ThemePreference
  setTheme: (theme: ThemePreference) => boolean
} {
  const theme = useSyncExternalStore(subscribeTheme, getTheme)
  return { theme, setTheme }
}
