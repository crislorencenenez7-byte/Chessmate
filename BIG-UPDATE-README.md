# ChessMate Big Update — Advance Server package

## What's included in this integration
- A new **Updates** navigation page.
- An original, self-contained Three.js 3D chess announcement scene.
- GSAP-driven camera movement and title entrance animation.
- Mobile-aware rendering: pixel ratio capped and low-power renderer preference enabled.
- Advance Server mode hides the scheduled update countdown; Original Server mode retains it.
- Original Game Introduction assets and routes are not used by the new Updates scene.
- No production deployment, Git push, or live database change is performed by this package.

## Install dependencies
From the project root:
```bash
npm install
npm install --prefix frontend-vite
```

## Advance Server preview
Copy `frontend-vite/.env.advance.example` to `frontend-vite/.env.local`:
```bash
cp frontend-vite/.env.advance.example frontend-vite/.env.local
```
Run the project's existing private test backend and Vite frontend using your existing private test setup. The Vite app should use the local test API only.

## Original Server build configuration
For an approved Original Server release, configure:
```env
VITE_CHESSMATE_SERVER_CHANNEL=original
VITE_MAINTENANCE_MODE=true
```
Do not copy the Advance Server env file into production.

## Important status
This is an integration starter, not a verified production release. The existing app already documents several incomplete parity/testing items in `MIGRATION-STATUS.md`. The new Updates scene is implemented in source, but a full Vite build and physical-device browser test still need to be run in the user's Termux environment after dependencies are installed. The three feature cards describe planned upgrade areas; they do not claim that every multiplayer/profile/gameplay enhancement has been implemented by this patch.
