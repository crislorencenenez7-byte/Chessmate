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
const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
if (!html.includes('id="home"') || !html.includes('./app.js') || !html.includes('./style.css')) {
  console.error('public/index.html is not the classic ChessMate homepage.');
  process.exit(1);
}
if (/\.\/assets\/index-[^"']+\.js/.test(html)) {
  console.error('The live homepage still points to a Vite React bundle.');
  process.exit(1);
}
const sw = fs.readFileSync(path.join(pub, 'sw.js'), 'utf8');
const coreMatch = sw.match(/const CORE\s*=\s*\[([\s\S]*?)\];/);
if (!coreMatch) {
  console.error('Service-worker CORE precache list not found.');
  process.exit(1);
}
const precache = [...coreMatch[1].matchAll(/["'](\.\/[^"']+)["']/g)].map(m => m[1]);
const missingCache = precache.filter(file => !fs.existsSync(path.join(pub, file.replace(/^\.\//, ''))));
if (missingCache.length) {
  console.error('Missing service-worker precache files:', missingCache.join(', '));
  process.exit(1);
}
console.log(`Release check passed: classic homepage + ${required.length} required files + ${precache.length} precache paths.`);
