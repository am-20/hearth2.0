import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces/opsz.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { AuthGate } from './auth/AuthGate'
import { startLook } from './lib/look'
import { registerServiceWorker } from './pwa'
import './styles.css'

startLook()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate>
      <App />
    </AuthGate>
  </StrictMode>,
)

registerServiceWorker()
