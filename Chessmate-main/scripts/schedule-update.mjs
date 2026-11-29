import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const description = process.argv.slice(2).join(' ').trim() || 'ChessMate improvements and new features';
const interval = 6 * 60 * 60 * 1000;
const now = Date.now();
const nextUpdate = new Date((Math.floor(now / interval) + 1) * interval);
const config = {
  enabled: true,
  version,
  scheduledAt: nextUpdate.toISOString(),
  intervalHours: 6,
  title: `ChessMate ${version} — Scheduled Update`,
  description: description.split('|').map(x => x.trim()).filter(Boolean)
};

for (const file of [path.join(root, 'frontend-vite/public/update.json'), path.join(root, 'public/update.json')]) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
}
console.log('Six-hour update metadata written.');
console.log('Next UTC update boundary:', nextUpdate.toISOString());
console.log('Changes:', config.description.join(' • '));
console.log('The live app uses the backend /api/updates timestamp and database update history.');
