# ChessMate — Announcement & Brilliant Move update

## Announcement dismissal
- The 7-second announcement banner dismissal is now persisted in `localStorage`, keyed by announcement ID (or the existing stable fallback key).
- Refreshing or reopening the PWA on the same browser/device will not show the same dismissed announcement again.
- A newly published announcement with a new ID/key can still appear.

## Always Show Brilliant Move
- The Owner/Admin account preference remains per-account through the existing preferences system.
- When enabled, the move suggestion arrow is now analyzed and shown in every ChessMate game mode, not only vs Computer.
- When disabled, the arrow is hidden.
- Guest and regular accounts do not get the admin-only setting or arrow.

## Future updates organization
- Continue publishing versioned release notes through the existing Updates page (`/updates` history), grouped by version and release date. Keep future release notes in that existing release-history flow rather than mixing them into temporary announcements.

## Verification
- Root unit tests: 13/13 passed.
- Dependency installation timed out in this environment, so the JSX parser and production frontend build were not run here.
- Review on an Android browser/PWA is still required before production deployment.
