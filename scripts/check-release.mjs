import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(project, 'public');

const required = [
  'index.html', 'app.js', 'style.css', 'pwa.js', 'sw.js', 'config.js',
  'manifest.webmanifest', 'update.json', 'version.json',
  'pieces/wK.svg', 'pieces/wQ.svg', 'pieces/wR.svg', 'pieces/wB.svg', 'pieces/wN.svg', 'pieces/wP.svg',
  'pieces/bK.svg', 'pieces/bQ.svg', 'pieces/bR.svg', 'pieces/bB.svg', 'pieces/bN.svg', 'pieces/bP.svg',
  'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm',
  'vendor/chess.js'
];

const missing = required.filter(file => !fs.existsSync(path.join(pub, file)));

if (missing.length) {
  console.error('Missing required public files:', missing.join(', '));
  process.exit(1);
}

// Root homepage must redirect to the React app.
const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');

if (!html.includes('./experimental-react/')) {
  console.error('Root homepage does not point to the React app.');
  process.exit(1);
}

// Validate the actual Vite React build.
const reactIndex = path.join(pub, 'experimental-react', 'index.html');

if (!fs.existsSync(reactIndex)) {
  console.error('React build is missing: public/experimental-react/index.html');
  process.exit(1);
}

const reactHtml = fs.readFileSync(reactIndex, 'utf8');

if (!/src=["']\.\/assets\/[^"']+\.js["']/.test(reactHtml)) {
  console.error('React homepage does not reference its JavaScript bundle.');
  process.exit(1);
}

const assets = [
  ...reactHtml.matchAll(/(?:src|href)=["'](\.\/assets\/[^"']+)["']/g)
].map(match => match[1]);

const missingAssets = assets.filter(asset =>
  !fs.existsSync(path.join(pub, 'experimental-react', asset.replace(/^\.\//, '')))
);

if (missingAssets.length) {
  console.error('Missing React build assets:', missingAssets.join(', '));
  process.exit(1);
}

// Validate service-worker precache files.
const sw = fs.readFileSync(path.join(pub, 'sw.js'), 'utf8');
const coreMatch = sw.match(/const CORE\s*=\s*\[([\s\S]*?)\];/);

if (!coreMatch) {
  console.error('Service-worker CORE precache list not found.');
  process.exit(1);
}

const precache = [
  ...coreMatch[1].matchAll(/["'](\.\/[^"']+)["']/g)
].map(match => match[1]);

const missingCache = precache.filter(file =>
  !fs.existsSync(path.join(pub, file.replace(/^\.\//, '')))
);

if (missingCache.length) {
  console.error('Missing service-worker precache files:', missingCache.join(', '));
  process.exit(1);
}

console.log(
  `Release check passed: React homepage + ${required.length} required files + ${assets.length} React assets + ${precache.length} precache paths.`
);
