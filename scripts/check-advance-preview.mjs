import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const env = await readFile(new URL('../frontend-vite/.env.production', import.meta.url), 'utf8')
const vite = await readFile(new URL('../frontend-vite/vite.config.js', import.meta.url), 'utf8')
const main = await readFile(new URL('../frontend-vite/src/main.jsx', import.meta.url), 'utf8')
const ignore = await readFile(new URL('../.gitignore', import.meta.url), 'utf8')
const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
const workflow = await readFile(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8')

assert.match(env, /^VITE_CHESSMATE_SERVER_CHANNEL=advance$/m)
assert.match(env, /^VITE_MAINTENANCE_MODE=false$/m)
assert.match(main, /import\.meta\.env\.VITE_MAINTENANCE_MODE !== 'false'/)
assert.match(vite, /isAdvance \? '\.\.\/public\/experimental-react' : '\.\.\/public'/)
assert.match(ignore, /^!frontend-vite\/.env\.production$/m)
assert.equal(vercel.outputDirectory, 'public/experimental-react')
assert.match(vercel.installCommand, /npm install --prefix frontend-vite/)
assert.match(workflow, /branches:\s*\n\s*- main/)
assert.doesNotMatch(workflow, /- advance\/big-update-preview/)
console.log('Advance preview configuration checks passed. Original Pages workflow remains main-only.')
