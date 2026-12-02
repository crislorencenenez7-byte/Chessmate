# ChessMate database upgrade

The server uses PostgreSQL through `DATABASE_URL`.

## Current release status

- The feature database migration is intentionally excluded from this merge.
- The existing server migration runner reads SQL files from `server/migrations/`.
- The deferred feature migration has not been approved for production use.
- No production database migration is performed by this release.

## Before a future database upgrade

1. Take a PostgreSQL provider backup or snapshot.
2. Reconcile the migration tracking schema with the server migration runner.
3. Test the migration against a staging database.
4. Review the migration and obtain approval before production use.
