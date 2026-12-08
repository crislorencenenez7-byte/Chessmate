export const RESOURCE_CACHE = 'chessmate-resource-packs-v1'

export const RESOURCE_PACKS = [
  {
    id: 'stockfish-lite',
    title: 'Stockfish 19 Lite',
    category: 'Optional',
    description: 'Optional verified cached copy of the bundled Stockfish 19 Lite engine. The game already includes a built-in copy; this pack adds a separately cached copy for offline resource storage.',
    requiredFor: ['Optional engine cache', 'Offline resource storage'],
    files: [
      {
        path: 'resources/stockfish/stockfish-19-lite-single.js',
        bytes: 28230,
        sha256: 'ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a'
      },
      {
        path: 'resources/stockfish/stockfish.wasm',
        bytes: 1845971,
        sha256: 'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de'
      }
    ]
  },
  {
    id: 'cinematic-media',
    title: 'Cinematic videos',
    category: 'Optional',
    description: 'ChessMate introduction at Big Upgrade cutscene. Hindi kailangan para makapaglaro; i-download lang kung gusto mong panoorin ang videos.',
    requiredFor: ['Game Introduction video', 'Big Upgrade cutscene'],
    files: [
      {
        path: 'resources/cinematics/ChessMate-Introduction-with-audio.mp4',
        bytes: 55814295,
        sha256: '411c9ceebbd8a4c40699961de8bf71fb3de2d2096d4c48b0ff4c2d80ca031e96'
      },
      {
        path: 'resources/cinematics/ChessMate-Big-Upgrade-Cutscene.mp4',
        bytes: 225109,
        sha256: '4a0e2923020377edda80a8e96fd211dce30a1b0e7c2c3f1edb39ac88e1f6a4e5'
      }
    ]
  }
]

export const formatBytes = value => {
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KB`
  return `${(value / (1024 * 1024)).toFixed(2)} MB`
}

export const packSize = pack => pack.files.reduce((sum, file) => sum + file.bytes, 0)

export function resourceUrl(path) {
  const base = (window.CHESSMATE_API_URL || '').replace(/\/+$/, '')
  return `${base}/${path.replace(/^\/+/, '')}`
}

export async function isPackInstalled(pack) {
  if (!('caches' in window)) return false
  const cache = await caches.open(RESOURCE_CACHE)
  for (const file of pack.files) {
    const response = await cache.match(resourceUrl(file.path))
    if (!response) return false
    const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
    const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
    if (hash !== file.sha256) {
      await cache.delete(resourceUrl(file.path))
      return false
    }
  }
  return true
}

export async function isStockfishInstalled() {
  return isPackInstalled(RESOURCE_PACKS[0])
}
