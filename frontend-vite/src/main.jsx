import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import MaintenanceScreen from './MaintenanceScreen.jsx'

const isInstalledPwa =
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isInstalledPwa ? <MaintenanceScreen /> : <App />}
  </StrictMode>,
)
