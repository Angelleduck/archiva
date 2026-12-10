import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { AuthContext } from '@renderer/auth/auth-context'
import RootLayout from '@renderer/pages/root'
import Import from '@renderer/pages/import'

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
function assert(condition, message) {
  if (!condition) throw new Error(message)
}
async function until(predicate, label) {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > 8000) throw new Error(`Timed out: ${label}`)
    await delay(10)
  }
}

window.runImportRegression = async () => {
  const selected = new Map(),
    requests = [],
    recent = [],
    released = []
  let nextNames = [],
    sequence = 0,
    selectionCalls = 0,
    pausedFile,
    copyGate,
    selectionGate
  const failures = new Set()
  window.api = {
    document: {
      selectFile: async () => {
        selectionCalls++
        const names = [...nextNames]
        if (selectionGate) await selectionGate.promise
        const data = names.map((filename) => ({
          filename,
          path: `C:/test-only/${filename}`,
          previewToken: `token-${++sequence}`
        }))
        data.forEach((file) => selected.set(file.previewToken, file))
        return { success: true, data }
      },
      releaseSelection: async (tokens) =>
        tokens.forEach((token) => {
          selected.delete(token)
          released.push(token)
        }),
      importFile: async ([file]) => {
        requests.push(file.filename)
        assert(selected.has(file.previewToken), `Import lost its selection: ${file.filename}`)
        if (file.filename === pausedFile) await copyGate.promise
        if (failures.has(file.filename)) return { filesNotImported: [file.filename] }
        recent.push({
          id: recent.length + 1,
          filename: file.filename,
          size: 1024,
          created_at: '2026-01-01'
        })
        return { filesNotImported: [] }
      },
      getRecent: async () => ({ success: true, data: [...recent] })
    }
  }
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <RootLayout />,
        children: [
          { path: 'import', element: <Import /> },
          { path: 'documents', element: <p>Documents page</p> }
        ]
      },
      { path: '/login', element: <p>Signed out</p> }
    ],
    { initialEntries: ['/import'] }
  )
  root.render(
    <StrictMode>
      <AuthContext.Provider
        value={{ status: { authenticated: true, registered: true, username: 'test' } }}
      >
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </StrictMode>
  )
  const selectButton = () =>
    [...host.querySelectorAll('button')].find((button) =>
      button.textContent.includes('Sélectionner des fichiers PDF')
    )
  const importButton = () =>
    [...host.querySelectorAll('button')].find((button) =>
      ['Importer les documents', 'Importation…'].includes(button.textContent)
    )
  const status = () => host.querySelector('[role="status"]')?.textContent || ''
  const select = async (...names) => {
    nextNames = names
    selectButton().click()
    await until(() => status().includes(`${names.length} fichier(s) prêt(s)`), 'selection')
  }
  const pause = (name) => {
    pausedFile = name
    copyGate = Promise.withResolvers()
  }
  const checks = []
  try {
    await until(() => selectButton(), 'initial page')
    await select('large.pdf', 'remaining.pdf')
    pause('large.pdf')
    importButton().click()
    importButton().click()
    await until(() => requests.length === 1, 'first copy')
    await router.navigate('/documents')
    await router.navigate('/import')
    await until(() => status().includes('0/2'), 'restored progress')
    assert(
      importButton().disabled && selectButton().disabled,
      'Navigation unlocked the active batch'
    )
    selectButton().click()
    importButton().click()
    assert(
      selectionCalls === 1 && requests.length === 1,
      'A second import/selection started while busy'
    )
    copyGate.resolve()
    await until(() => status() === 'Aucun fichier sélectionné', 'first batch completion')
    await until(() => host.textContent.includes('remaining.pdf'), 'recent files refresh')
    assert(
      requests.join(',') === 'large.pdf,remaining.pdf',
      'The original queue did not finish exactly once'
    )
    assert(selected.size === 2, 'Completion invalidated previews from the current selection')
    checks.push('navigation preserves progress and the active batch; duplicate starts blocked')

    await select('light.pdf')
    assert(selected.size === 1, 'Replacing the selection did not release the earlier previews')
    importButton().click()
    await until(() => status() === 'Aucun fichier sélectionné', 'next batch')
    assert(
      recent.some((file) => file.filename === 'light.pdf'),
      'The next batch did not import'
    )
    checks.push('a new batch imports after the first completes')

    failures.add('retry.pdf')
    await select('retry.pdf', 'ok.pdf')
    importButton().click()
    await until(() => status() === '1 fichier(s) prêt(s) à importer', 'partial failure')
    assert(
      host.querySelector('button[aria-label="Retirer retry.pdf de la sélection"]'),
      'Failed file was lost'
    )
    assert(
      !host.querySelector('button[aria-label="Retirer ok.pdf de la sélection"]'),
      'Successful file remained selected'
    )
    failures.delete('retry.pdf')
    importButton().click()
    await until(() => status() === 'Aucun fichier sélectionné', 'retry')
    assert(
      requests.filter((name) => name === 'ok.pdf').length === 1,
      'Retry duplicated a successful file'
    )
    checks.push('failed files stay selected and retry does not repeat successful files')

    await select('background.pdf', 'background-next.pdf')
    pause('background.pdf')
    importButton().click()
    await until(() => requests.includes('background.pdf'), 'background copy')
    await router.navigate('/documents')
    copyGate.resolve()
    await until(
      () => recent.some((file) => file.filename === 'background-next.pdf'),
      'background completion'
    )
    await router.navigate('/import')
    await until(() => status() === 'Aucun fichier sélectionné', 'completed job on return')
    checks.push('imports can finish while another page is open')

    await select('cancelled.pdf', 'must-not-start.pdf')
    pause('cancelled.pdf')
    importButton().click()
    await until(() => requests.includes('cancelled.pdf'), 'copy before logout')
    await router.navigate('/login')
    await until(() => selected.size === 0, 'logout cleanup')
    copyGate.resolve()
    await delay(50)
    assert(!requests.includes('must-not-start.pdf'), 'Queue continued after logout')
    checks.push('logout releases selections and stops queued work')

    await router.navigate('/import')
    await until(() => selectButton(), 'new session')
    selectionGate = Promise.withResolvers()
    nextNames = ['late-selection.pdf']
    const previousCalls = selectionCalls
    selectButton().click()
    await until(() => selectionCalls === previousCalls + 1, 'pending dialog')
    await router.navigate('/login')
    const previousReleases = released.length
    selectionGate.resolve()
    await until(() => released.length > previousReleases, 'late selection cleanup')
    assert(selected.size === 0, 'Selection arriving after logout was retained')
    checks.push('a dialog completing after logout cannot restore a selection')
    return { passed: true, checks }
  } finally {
    root.unmount()
    router.dispose()
    host.remove()
  }
}
