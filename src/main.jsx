// react-scan precisa ser carregado antes de react-dom; no build de produção
// este módulo é substituído por um stub vazio (ver vite.config.js).
import './lib/reactScan'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import { initTelemetry } from './lib/telemetry'

initTelemetry()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)
