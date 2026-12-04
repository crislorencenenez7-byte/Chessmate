# ChessMate database upgrade

The server uses PostgreSQL through `DATABASE_URL`. The `data/chessmate.db` file in older project archives is a local SQLite artifact and is not used by `server-postgres.js`.

## What changed

- Added an idempotent, additive PostgreSQL migration at `migrations/001_feature_database.sql`.
- `initDb()` applies the migration in a transaction after the existing core tables are initialized.
- Existing users, ratings, matches, purchases, clans, and tournament rows are not deleted or rewritten by this migration.
- Added storage tables for friendships, daily puzzles and attempts, match replay data, ranked seasons, achievements, notifications, user preferences, spectator access, and server-authoritative feature release gates.
- Added supporting indexes and foreign keys.

## Before production deployment

1. Take a PostgreSQL provider backup/snapshot.
2. Test against a staging database first.
3. Deploy the server code with the same `DATABASE_URL` only after confirming the backup.
4. Check startup logs for `PostgreSQL tables and feature migrations are ready.`

This migration creates storage only. The corresponding feature APIs and UI still need to be implemented and tested before those features can be advertised as available. The release-gate table is storage for the planned two-hour unlock; it does not itself start a timer or unlock features.
