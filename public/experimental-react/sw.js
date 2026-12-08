const CACHE_NAME = 'chessmate-react-shell-v7';
const RESOURCE_API = 'https://chessmate-api-djx5.onrender.com';
const appRoot = new URL('./', self.registration.scope).href;
const legacyPage = new URL('legacy.html', appRoot).href;

// Keep the legacy chess client usable offline while the React shell is the default app.
const CORE = [
  appRoot,
  legacyPage,
  './legacy-pwa.js',
  './app.js',
  './style.css',
  './pwa.js',
  './manifest.webmanifest',
  './config.js',
  './avatars/stockfish.svg', './avatars/fischer.svg', './avatars/mittens.svg',
  './avatars/master.svg', './avatars/club.svg', './avatars/beginner.svg',
  './vendor/chess.js',
  './js/engine.js',
  './js/classify.js',
  './themes/marble-sapphire.svg',
  './themes/marble-emerald.svg',
  './themes/marble-cream.svg',
  './js/mate-fx.js',
  './themes/board-sapphire.webp',
  './themes/board-obsidian.webp',
  './themes/board-aurora.webp',
  './themes/board-forest.webp',
  './themes/mate-obsidian.webp',
  './themes/mate-rose.webp',
  './themes/board-rose.webp',
  './themes/art-rose.webp',
  './themes/mate-aurora.webp',
  './themes/mate-forest.webp',
  './themes/art-obsidian.webp',
  './themes/art-aurora.webp',
  './themes/art-forest.webp',
  './themes/art-sapphire.webp',
  './js/themes.js',
  './js/pixi-fx.js',
  './js/admin-royal-fx.js',
  './themes/board-admin.svg',
  './themes/admin-frame.svg',
  './themes/admin-panel-left.svg',
  './themes/admin-panel-right.svg',
  './themes/admin-royal-board.svg',
  './vendor/pixi.min.mjs',
  './engine/stockfish-19-lite-single.js',
  './engine/stockfish-19-lite-single.wasm',
  './pieces/wK.svg', './pieces/wQ.svg',
  './pieces/wR.svg', './pieces/wB.svg',
  './pieces/wN.svg', './pieces/wP.svg',
  './pieces/bK.svg', './pieces/bQ.svg',
  './pieces/bR.svg', './pieces/bB.svg',
  './pieces/bN.svg', './pieces/bP.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE))
      .catch(error => console.warn('ChessMate offline precache incomplete:', error))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key =>
          (key.startsWith('chessmate-react-shell-') || key.startsWith('chessmate-shell-')) &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;

  // Read only SHA-256-verified resource copies.
  // ResourceCenter owns writes after successful size and hash verification.
  if (url.origin === RESOURCE_API && url.pathname.startsWith('/resources/')) {
    event.respondWith(
      caches.open('chessmate-resource-packs-v1').then(cache =>
        cache.match(request).then(cached => cached || fetch(request))
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/') || url.pathname.includes('/socket.io/') || url.pathname.endsWith('/update.json')) return;

  // The game already bundles Stockfish. If its verified optional resource
  // pack is installed, use that cached JS/WASM copy; otherwise keep the
  // existing same-origin bundled engine as fallback.
  const engineFiles = {
    '/engine/stockfish-19-lite-single.js': `${RESOURCE_API}/resources/stockfish/stockfish-19-lite-single.js`,
    '/engine/stockfish-19-lite-single.wasm': `${RESOURCE_API}/resources/stockfish/stockfish.wasm`
  };
  const resourceCopy = engineFiles[url.pathname];
  if (resourceCopy) {
    event.respondWith(
      caches.match(resourceCopy).then(cached => cached || caches.match(request).then(local => local || fetch(request)))
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
        return response;
      }).catch(() => caches.match(request).then(cached =>
        cached || (url.pathname.endsWith('/legacy.html') ? caches.match(legacyPage) : caches.match(appRoot))
      ))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }))
  );
});
