import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import MaintenanceScreen from './MaintenanceScreen.jsx'

const maintenanceMode = import.meta.env.VITE_MAINTENANCE_MODE !== 'false'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  let hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) window.location.reload()
    hadController = true
  })
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
    scope: import.meta.env.BASE_URL,
    updateViaCache: 'none'
  }).catch(error => console.error('Service worker registration failed:', error)))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {maintenanceMode ? <MaintenanceScreen /> : <App />}
  </StrictMode>,
)
