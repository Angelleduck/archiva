export type ThemePreference = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'archiva.theme'
const listeners = new Set<() => void>()
let preference: ThemePreference = 'system'
let media: MediaQueryList | undefined

function parseTheme(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system'
}

function applyTheme(): void {
  const dark = preference === 'dark' || (preference === 'system' && !!media?.matches)
  document.documentElement.classList.toggle('dark', dark)
}

function notify(): void {
  for (const listener of listeners) listener()
}

/** Called before React renders, including on the login and registration screens. */
export function initializeTheme(): void {
  if (media) return
  media = window.matchMedia('(prefers-color-scheme: dark)')
  try {
    preference = parseTheme(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    // A blocked preferences store must not prevent the app from opening.
  }
  applyTheme()
  media.addEventListener('change', applyTheme)
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    preference = parseTheme(event.newValue)
    applyTheme()
    notify()
  })
}

export function getTheme(): ThemePreference {
  return preference
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Applies immediately; returns false if the choice could not be saved. */
export function setTheme(theme: ThemePreference): boolean {
  preference = theme
  applyTheme()
  notify()
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
    return true
  } catch {
    return false
  }
}
