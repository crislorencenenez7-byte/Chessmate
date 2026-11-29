(() => {
  const $ = id => document.getElementById(id);

  const installBanner = $('pwa-banner');
  const installMessage = $('pwa-message');
  const installAction = $('pwa-action');
  const installClose = $('pwa-close');


  if (!('serviceWorker' in navigator)) return;

  let installPrompt = null;
  let registration = null;
  let refreshing = false;

  const hadController = !!navigator.serviceWorker.controller;

  // Install prompt
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;

    if (!installBanner || !installMessage || !installAction) return;

    installMessage.textContent = 'Install ChessMate for quick access.';
    installAction.textContent = 'Install';
    installAction.hidden = false;
    installBanner.hidden = false;

    installAction.onclick = async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      installBanner.hidden = true;
    };
  });

  installClose?.addEventListener('click', () => {
    installBanner.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    if (installBanner) installBanner.hidden = true;
  });

  // Reload only after an existing app receives its new controller.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  navigator.serviceWorker.register('./sw.js', {
    scope: './',
    updateViaCache: 'none'
  }).then(async reg => {

    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker) return;

      worker.addEventListener('statechange', () => {      });
    });


    await reg.update().catch(() => {});

    window.addEventListener('focus', () => {
      reg.update().catch(() => {});
    });

    window.addEventListener('online', () => {
      reg.update().catch(() => {});
    });

  }).catch(error => {
    console.error('ChessMate Service Worker registration failed:', error);
  });
})();
