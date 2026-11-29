# ChessMate 3.1.0 — Full System Upgrade

## Included
- Redesigned Admin Dashboard with clearer control-center layout.
- Event scheduling with start and end date/time; event activity is calculated automatically.
- Persistent global announcements stored in PostgreSQL and shown in a banner at the top of the app.
- Verified Admin/Owner-only Admin Royal Board equip support.
- Global Always Show Brilliant Move setting now controls the directional arrow for AI games.
- Smaller Brilliant Move arrow, themed vertical evaluation rail on the left, and removal of the lower player strip.
- Consistent `3.1.0` version metadata across active packages and version manifests.

## Termux release command
From the existing Git clone, after extracting this ZIP over `~/Chessmate-github`:

```bash
cd ~/Chessmate-github && bash scripts/release.sh
```

The script increments the patch version across package and version manifests, runs frontend lint and build, then commits and pushes the current Git branch. It stops before pushing if a check fails.

## Validation note
Backend JavaScript syntax and JSX transpilation checks passed in the build workspace. A full Vite build could not be completed in the packaging environment because the npm registry dependency install did not finish. The release script runs lint and the production build in Termux before committing or pushing.
