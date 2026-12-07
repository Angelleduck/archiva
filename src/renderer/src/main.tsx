import './assets/main.css'
import '@pdfslick/react/dist/pdf_viewer.css'

import { createRoot } from 'react-dom/client'
import App from './App'

// PDFSlick currently does not tear down its viewer in its hook cleanup;
// StrictMode's development-only effect replay would create two viewers.
createRoot(document.getElementById('root')!).render(<App />)
