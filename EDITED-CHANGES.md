# ChessMate 4.1.1 — No Update Timers

Changes in this archive:
- Removed the scheduled-update countdown/banner styling from the React and legacy source styles.
- Removed the obsolete `scripts/schedule-update.mjs` generator.
- Kept both update manifests disabled (`enabled: false`).
- Kept the Updates page, release notes, and release history.
- Kept normal PWA service-worker update behavior.
- Updated the 4.1.1 release notes and README to describe the no-timer behavior.
- Changed `scripts/release.sh` into a verification/build script only. It does not bump the version, commit, push, or deploy.

Checks completed here:
- `npm test`: 13/13 passed.
- `npm run check:jsx`: 30 files parsed, 0 syntax errors.
- `node --check server-postgres.js`: passed.
- `node --check server/v410.js`: passed.
- `bash -n scripts/release.sh`: passed.

The frontend dependency installation timed out in this environment, so the Vite production build was not rerun here. Run `bash scripts/release.sh` in Termux before committing/pushing; it performs the build and checks and does not push or deploy.
