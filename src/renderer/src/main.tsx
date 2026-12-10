import './assets/main.css'

import { createRoot } from 'react-dom/client'
import App from './App'
import { initializeTheme } from './lib/theme'

initializeTheme()
createRoot(document.getElementById('root')!).render(<App />)
