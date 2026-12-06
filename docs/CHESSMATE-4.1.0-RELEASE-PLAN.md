# ChessMate 4.1.0 Release & Auto-Promotion Plan

- Development branch: `advance-server`
- Production branch: `main`
- Scheduled time: **2026-12-13 12:00:00 Asia/Manila (UTC+08:00)**
- Timer source: `frontend-vite/public/update.json`

The workflow validates the current `advance-server` head (server syntax, frontend lint, Advance-channel build, release bundle check). Before the timer it never merges. Once due and checks pass, it creates/reuses a PR from `advance-server` to `main` and requests a normal merge.

GitHub scheduled workflows run from the default branch, so `.github/workflows/timed-release.yml` must be installed on `main` before the scheduled date. Enable Actions and allow `GITHUB_TOKEN` permissions `contents: write` and `pull-requests: write`. Branch protection and required reviews/checks are respected; a blocked merge fails safely. No PAT is stored in the repository.

**Status:** This ZIP contains the feature scope, timer manifest, and ready-to-install automation. It does not implement all seven feature categories, and the automation is not active until the workflow is installed on `main` and repository permissions are configured.
