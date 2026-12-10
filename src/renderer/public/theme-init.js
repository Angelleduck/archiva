// Runs before the app's stylesheet and React to avoid a light flash on startup.
;(() => {
  let theme = 'system'
  try {
    theme = localStorage.getItem('archiva.theme') || 'system'
  } catch {
    // The system preference still works when local storage is unavailable.
  }
  document.documentElement.classList.toggle(
    'dark',
    theme === 'dark' ||
      (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  )
})()
