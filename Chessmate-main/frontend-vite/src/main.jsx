import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import MaintenanceScreen from './MaintenanceScreen.jsx'


function showChessMateError(message) {
  let panel = document.getElementById('chessmate-runtime-error');
  if (!panel) {
    panel = document.createElement('pre');
    panel.id = 'chessmate-runtime-error';
    Object.assign(panel.style, {
      position: 'fixed', inset: '0', zIndex: '999999',
      margin: '0', padding: '24px', overflow: 'auto',
      background: '#160b0b', color: '#ffb4b4',
      font: '14px monospace', whiteSpace: 'pre-wrap'
    });
    document.body.appendChild(panel);
  }
  panel.textContent = 'CHESSMATE RUNTIME ERROR\\n\\n' + message;
}

window.addEventListener('error', event => {
  showChessMateError(event.message + '\\n' + (event.error?.stack || ''));
});

window.addEventListener('unhandledrejection', event => {
  showChessMateError(String(event.reason?.stack || event.reason));
});

const maintenanceMode = import.meta.env.VITE_MAINTENANCE_MODE !== 'false'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  let hadController = !!navigator.serviceWorker.controller
  const applyPendingUpdate = () => { if (window.__CHESSMATE_PENDING_RELOAD && !window.__CHESSMATE_ACTIVE_MATCH) window.location.reload() }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) {
      if (window.__CHESSMATE_ACTIVE_MATCH) window.__CHESSMATE_PENDING_RELOAD = true
      else window.location.reload()
    }
    hadController = true
  })
  window.addEventListener('chessmate-match-ended', applyPendingUpdate)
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
