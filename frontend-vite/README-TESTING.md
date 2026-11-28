# ChessMate Complete Testing Package

This package contains the existing ChessMate application and a React/Vite premium dashboard integration.

## Included

- Existing Express + Socket.IO backend (`server-postgres.js`)
- PostgreSQL schema/migrations (`db.js`)
- Existing production client and assets (`public/`), including Stockfish WASM, chess pieces, themes, PWA and game client
- React 19 + Vite dashboard (`frontend-vite/`)
- React dashboard API integration for register, login, current account, leaderboard and match history
- Existing full chess gameplay remains available through the original client while the React migration is developed

## Requirements

- Node.js 22.13 or newer
- PostgreSQL database
- Existing valid `DATABASE_URL` and a long random `JWT_SECRET`

Do not use production credentials in a shared ZIP. Create a local `.env` in the project root from `.env.example` and supply your own test database credentials.

Example `.env`:

```env
PORT=3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
JWT_SECRET=replace-with-a-long-random-secret
FRONTEND_ORIGIN=
```

The backend intentionally refuses to start without `DATABASE_URL` and `JWT_SECRET`. This package does not contain your private database or credentials.

## Local test setup (Termux)

Terminal 1 — install backend dependencies and start API/game server:

```bash
cd ~/ChessMate
npm ci
npm run dev
```

Terminal 2 — install and start React/Vite:

```bash
cd ~/ChessMate/frontend-vite
npm ci
npm run dev
```

Open `http://localhost:5173/`.

Vite proxies `/api` and `/socket.io` to `http://127.0.0.1:3000`. The dashboard login/register uses the existing `/api/register`, `/api/login`, `/api/me`, `/api/leaderboard`, and `/api/history` endpoints. The existing complete game client remains at `http://localhost:3000/`.

## Production build preview

```bash
cd ~/ChessMate/frontend-vite
npm ci
npm run build
```

Vite writes the compiled dashboard to `public/premium/`. The existing Express static server and GitHub Pages workflow serve files from `public/`. The premium dashboard will be at `/premium/` after the built `public/` directory is deployed.

## Important integration status

This is a staged migration, not a completed replacement of every legacy screen. Authentication and dashboard data are connected to the existing backend. The chess game, AI, friends/rooms, admin tools, economy, clans and tournaments still use the existing original ChessMate client. The React dashboard opens that client for gameplay; those screens have not yet been rewritten as React components.

Before deployment, test against a separate PostgreSQL test database and verify login, registration, profile, leaderboard, history, Socket.IO rooms and Stockfish locally. Never point experimental builds at production data unless you deliberately intend to test against it.
