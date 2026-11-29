# ChessMate 3.1.2 — Board Focus Update

- Removed the player strip and all lower/right-side game panels from the active chessboard view.
- Kept the board, Back, Flip Board, and the theme-aware vertical Evaluation rail on Analysis Board.
- Changed the Brilliant Move indicator to a straight, compact arrow with a small arrowhead.
- Improved API 404 diagnostics so shared API calls display the exact backend route that returned 404.

## Important API note
The production frontend is configured to call `https://chessmate-api-djx5.onrender.com`. A 404 from a click means the backend returned 404 for a particular API route. The exact button/action is needed to identify and repair that route; this source update makes the failing route visible in the error message. Do not change the backend URL without verifying the actual deployed backend.

## Build and deploy
From the project root in Termux:

```bash
npm ci --prefix frontend-vite --no-audit --no-fund
npm run lint --prefix frontend-vite
VITE_MAINTENANCE_MODE=false npm run build --prefix frontend-vite
```

Then commit and push `main` to trigger the GitHub Pages workflow.
