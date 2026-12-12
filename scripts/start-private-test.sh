#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -f .env.test ]]; then
  echo "Missing .env.test. Copy .env.test.example to .env.test and configure a LOCAL test database."
  exit 1
fi
set -a
# shellcheck disable=SC1091
source ./.env.test
set +a
: "${DATABASE_URL:?Set DATABASE_URL in .env.test}"
: "${JWT_SECRET:?Set a unique JWT_SECRET in .env.test}"
DB_HOST="$(node -e 'try{console.log(new URL(process.argv[1]).hostname)}catch{process.exit(1)}' "$DATABASE_URL")"
case "$DB_HOST" in localhost|127.0.0.1|::1) ;; *)
  echo "Safety stop: private test server only accepts a local PostgreSQL DATABASE_URL."
  echo "Do not point the test server at your production database."
  exit 1
esac
export HOST=127.0.0.1
export PORT="${PORT:-3100}"
echo "Private ChessMate test server: http://127.0.0.1:${PORT}"
echo "Database host verified as local: ${DB_HOST}"
exec node server-postgres.js
