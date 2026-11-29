#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")/.."
command -v node >/dev/null 2>&1 || { echo "Node.js is required."; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "npm is required."; exit 1; }
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "This folder is not a Git repository."; exit 1; }

BRANCH="$(git branch --show-current)"
REMOTE="$(git remote get-url origin 2>/dev/null || true)"
[ -n "$REMOTE" ] || { echo "Git remote 'origin' is missing."; exit 1; }
[ -n "$BRANCH" ] || { echo "Could not detect the current branch."; exit 1; }

VERSION="$(node -e "const p=require('./package.json');const a=p.version.split('.').map(Number);a[2]=(a[2]||0)+1;process.stdout.write(a.join('.'))")"
export CHESSMATE_RELEASE_VERSION="$VERSION"

node --input-type=module <<'NODE'
import fs from 'node:fs';
const version=process.env.CHESSMATE_RELEASE_VERSION;
const json=(p)=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,o)=>fs.writeFileSync(p,JSON.stringify(o,null,2)+'\n');
for (const p of ['package.json','frontend-vite/package.json']) {
  const o=json(p); o.version=version; write(p,o);
}
for (const p of ['package-lock.json','frontend-vite/package-lock.json']) {
  if(!fs.existsSync(p)) continue;
  const o=json(p); o.version=version;
  if(o.packages?.['']) o.packages[''].version=version;
  write(p,o);
}
for (const p of ['frontend-vite/public/version.json','public/version.json','public/premium/version.json','public.before-react-build/version.json','public.before-react-build/premium/version.json']) {
  if(fs.existsSync(p)) write(p,{version});
}
for (const p of ['frontend-vite/public/update.json','public/update.json','public.before-react-build/update.json']) {
  if(!fs.existsSync(p)) continue;
  const o=json(p);
  o.version=version;
  o.enabled=false;
  o.title=`ChessMate ${version} — Full System Upgrade`;
  o.description=['ChessMate frontend and backend release','Admin Dashboard and scheduled event improvements','Persistent announcements and board equip fixes'];
  write(p,o);
}
console.log(`All active ChessMate version files updated to ${version}`);
NODE

if [ ! -x "frontend-vite/node_modules/.bin/vite" ] || [ ! -x "frontend-vite/node_modules/.bin/oxlint" ]; then
  echo "===== INSTALL FRONTEND DEPENDENCIES ====="
  npm ci --prefix frontend-vite --no-audit --no-fund
fi

echo "===== SERVER SYNTAX ====="
node --check server-postgres.js

echo "===== FRONTEND LINT ====="
npm run lint --prefix frontend-vite

echo "===== FRONTEND BUILD ====="
VITE_MAINTENANCE_MODE=false npm run build --prefix frontend-vite

echo "===== GIT COMMIT & PUSH ====="
git add -A
if git diff --cached --quiet; then
  echo "No staged changes to commit."
else
  git commit -m "ChessMate v${VERSION}: full admin and arena upgrade"
fi
git push origin "$BRANCH"
echo "SUCCESS: ChessMate v${VERSION} built and pushed from branch ${BRANCH}."
