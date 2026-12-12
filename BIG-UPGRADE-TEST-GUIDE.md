# ChessMate Big Upgrade — private test package

## Event schedule (Philippine Time, UTC+8)

- Banner appears: Sunday, December 6, 2026 at 10:00 AM PHT.
- Launch cutscene: Sunday, December 13, 2026 at 10:00 AM PHT.
- The server publishes its current time and schedule through `/api/upgrade-event`.
- Logged-in accounts that have not watched the launch cutscene see it on/after launch, including accounts that log in later.
- Completion is saved in `users.big_upgrade_seen_at`.

The cutscene video is `frontend-vite/public/media/events/ChessMate-Big-Upgrade-Cutscene.mp4`.

## IMPORTANT: isolate testing from production

The private test server script refuses any database host except localhost/127.0.0.1/::1.
It binds the backend to `127.0.0.1`, so it is not exposed to the public internet.
Never put production database credentials in `.env.test`.

## Termux setup

1. Install PostgreSQL locally if it is not already available. Create a dedicated test database named `chessmate_test` and ensure the local PostgreSQL service is running.
2. In the project root:

```bash
cp .env.test.example .env.test
nano .env.test
```

Set a unique random `JWT_SECRET`. Keep the local `DATABASE_URL` pointing to `localhost:5432/chessmate_test`. Do not use the production Render database.

3. Install dependencies and start the private backend:

```bash
npm ci
bash scripts/start-private-test.sh
```

4. In a second Termux session:

```bash
cd ~/Chessmate-github
npm --prefix frontend-vite ci
npm --prefix frontend-vite run dev -- --host 127.0.0.1
```

5. Open `http://127.0.0.1:5173` on the same device. Register a throwaway test account.

## Preview the banner and cutscene

While the Vite development server is running, open:

`http://127.0.0.1:5173/?cmUpgradePreview=1`

The preview switch only works in Vite development mode; it is not enabled in production builds.
The preview requires a logged-in test account. The preview cutscene completion is saved only to the local test database.

## Production release

The event schedule and cutscene are included in the source but are not deployed automatically by this ZIP.
Run the project's checks/build, review the changes, then commit and push only after you approve the release.
The scheduled production event requires the updated backend and frontend to both be deployed.

## Build and release checks

From the project root, `bash scripts/release.sh` now installs both dependency sets, builds the Vite frontend into `public/experimental-react`, runs the test suite and release checks. It does not commit or push anything.
