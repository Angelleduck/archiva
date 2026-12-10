import { createHashRouter, Navigate, RouterProvider } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import RootLayout from './pages/root'
import Home from './pages/home'
import Import from './pages/import'
import Folders from './pages/folders'
import Folder from './pages/folder'
import Document from './pages/document'
import { Toaster } from 'react-hot-toast'
import Settings from './pages/settings'
import { AuthProvider } from './auth/auth-provider'
import { useAuth } from './auth/auth-context'
import { Login, Register } from './pages/auth'
const PDFViewerPage = lazy(() => import('./pages/pdf-viewer'))

function PDFViewerRoute(): React.JSX.Element {
  return (
    <Suspense fallback={<p>Chargement du PDF…</p>}>
      <PDFViewerPage />
    </Suspense>
  )
}

function ProtectedLayout(): React.JSX.Element {
  const { status } = useAuth()
  if (!status.authenticated) {
    return <Navigate to={status.registered ? '/login' : '/register'} replace />
  }
  return <RootLayout />
}

const router = createHashRouter([
  {
    path: '/',
    element: <ProtectedLayout />,
    children: [
      {
        index: true,
        element: <Home />
      },
      {
        path: 'import',
        element: <Import />
      },
      {
        path: 'documents',
        element: <Document />
      },
      {
        path: 'documents/:id/view',
        element: <PDFViewerRoute />
      },
      {
        path: 'import/preview/:token',
        element: <PDFViewerRoute />
      },
      {
        path: 'folders',
        element: <Folders />
      },
      {
        path: 'folders/:id',
        element: <Folder />
      },
      {
        path: 'settings',
        element: <Settings />
      }
    ]
  },
  { path: '/login', element: <Login /> },
  { path: '/register', element: <Register /> },
  { path: '*', element: <Navigate to="/" replace /> }
])

function App(): React.JSX.Element {
  return (
    <>
      <Toaster
        position="bottom-right"
        reverseOrder={false}
        toastOptions={{ className: 'app-toast' }}
      />
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </>
  )
}

export default App
