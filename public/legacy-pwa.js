(() => {
  const $ = id => document.getElementById(id)
  const installBanner = $('pwa-banner')
  const installMessage = $('pwa-message')
  const installAction = $('pwa-action')
  const installClose = $('pwa-close')
  if (!('serviceWorker' in navigator)) return

  let installPrompt = null
  let refreshing = false
  const hadController = !!navigator.serviceWorker.controller

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    installPrompt = event
    if (!installBanner || !installMessage || !installAction) return
    installMessage.textContent = 'Install ChessMate for quick access.'
    installAction.textContent = 'Install'
    installAction.hidden = false
    installBanner.hidden = false
    installAction.onclick = async () => {
      if (!installPrompt) return
      installPrompt.prompt()
      await installPrompt.userChoice
      installPrompt = null
      installBanner.hidden = true
    }
  })
  installClose?.addEventListener('click', () => { installBanner.hidden = true })
  window.addEventListener('appinstalled', () => { if (installBanner) installBanner.hidden = true })
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return
    refreshing = true
    window.location.reload()
  })

  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(async registration => {
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing
      if (!worker) return
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) worker.postMessage({ type: 'SKIP_WAITING' })
      })
    })
    await registration.update().catch(() => {})
    if (registration.waiting && navigator.serviceWorker.controller) registration.waiting.postMessage({ type: 'SKIP_WAITING' })
    window.addEventListener('focus', () => { registration.update().catch(() => {}) })
    window.addEventListener('online', () => { registration.update().catch(() => {}) })
  }).catch(error => console.error('ChessMate Service Worker registration failed:', error))
})()
