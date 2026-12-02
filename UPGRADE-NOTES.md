# ChessMate database foundation update

- Added a safe, repeatable PostgreSQL schema migration for the planned feature set.
- Preserved the existing PostgreSQL core schema and user/game data.
- Added database storage foundations for friends, puzzles, replays, ranked seasons, achievements, notifications, player preferences, spectators, and release gates.
- Excluded the local SQLite database and local secrets from the release ZIP.

The feature storage is not the same as complete feature implementation. API, gameplay integration, UI, and end-to-end tests remain required.
