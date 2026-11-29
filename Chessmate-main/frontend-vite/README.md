# ChessMate React/Vite Frontend

This is the active native React 19 + Vite client. It does not embed or redirect to the legacy frontend.

## Local development

From the project root, start the existing backend in one terminal:

```bash
npm install
npm start
```

In another terminal:

```bash
npm install --prefix frontend-vite
npm run dev --prefix frontend-vite
```

Open the Vite URL shown in the terminal. The development server proxies `/api` and `/socket.io` to `http://127.0.0.1:3000`.

The maintenance gate is enabled by default. For local QA only, add `frontend-vite/.env.local`:

```env
VITE_MAINTENANCE_MODE=false
```

Do not disable the production maintenance gate until the full acceptance checklist has passed.

## Build

```bash
npm install --prefix frontend-vite
npm run build --prefix frontend-vite
```

Vite writes the production site to the repository root `public/` directory. The Express backend serves that directory, and the GitHub Pages workflow builds it before upload.

## Key modules

- `src/components/board/ChessBoard.jsx` — native React chessboard, game state, Stockfish AI, move review, and checkmate sequence.
- `src/components/shop/DiamondShop.jsx` — live economy catalog, purchases, equips, top-up intent, and ledger.
- `src/pages/CommunityAdmin.jsx` — clan/tournament and protected Admin panels.
- `src/engine/` — Stockfish worker controller and original move classifier.
- `src/components/effects/` — migrated original theme, PixiJS/Canvas and Admin Royal effects.
- `public/` — original game pieces, avatars, board artwork, Stockfish worker and WASM.
