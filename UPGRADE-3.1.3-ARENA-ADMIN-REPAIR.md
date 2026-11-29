# ChessMate 3.1.3 — Arena & Admin Repair

- VS Computer now opens an opponent and board setup before the match. Opponent strength is selectable.
- Owned boards, equipped board, Classic, and verified Admin Royal board can be selected.
- Evaluation rail is enabled for VS Computer and Analysis Board, with board-theme styling.
- Admin event schedule is saved separately from event activation. Events only run after Start Event; End Event stops immediately.
- Announcement API route is included and health endpoint reports deployed version and key routes.
- Admin dashboard announcement read failure no longer blocks event, wallet, tournament, or Admin Board data loading.
- Admin account refresh now updates wallet board state so the equipped Admin Royal Board appears in VS Computer.
- Render auto-deploy is enabled in render.yaml. If the Render dashboard overrides this setting, manually deploy the latest commit.

Checks: Node syntax and JSON validation are run before packaging. A full Vite build is attempted separately; see delivery note if dependencies are unavailable.


## Deployment verification

After the GitHub push and Render deployment, open `https://chessmate-api-djx5.onrender.com/api/health`. It should return JSON with `ok: true`, version `3.1.4` after the release script runs, and the `/api/announcement` route in its route list. If it still reports an older version or a 404, trigger **Manual Deploy → Deploy latest commit** in the Render service dashboard; GitHub Pages and Render are separate deployments.

Build note: `node --check` passed for the backend and JSX transpile syntax checks passed for all 11 frontend JSX files. The full Vite build could not be completed in this environment because `npm ci --prefix frontend-vite` timed out while fetching dependencies. The release script runs lint and the production build before it pushes.
