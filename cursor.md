# LeetSync — Cursor Agent Context

> Read this first. Avoid scanning the whole repo unless the task requires it.

## What this is

LeetCode accepted-submission → GitHub sync. Monorepo: FastAPI backend, React dashboard, Chrome MV3 extension, shared TS types.

## Repo map (read only what you need)

```
backend/app/
  main.py              # FastAPI app, CORS, routers, exception handlers
  config.py            # Settings from .env
  models/__init__.py   # SQLAlchemy: User, Repository, SyncHistory, Analytics, Settings
  routers/             # auth, sync, repositories, settings, analytics, notifications, health
  services/            # Business logic (sync_service, github_service, analytics_service, …)
  schemas/             # Pydantic request/response (camelCase aliases for JSON)
  repositories/        # DB access layer

frontend/src/
  routes/index.tsx     # /dashboard, /history, /settings, /auth/callback, /auth/extension
  services/api/client.ts  # All API calls + token refresh + field normalization
  pages/               # Dashboard, History, Settings, Login
  hooks/useAuth.tsx    # JWT in localStorage, OAuth flow

extension/src/
  background/index.ts  # Sync orchestration, state machine, API calls
  content/
    index.ts           # LeetCode page: detector init, dedupe
    extractor.ts       # Parse submission + Monaco line-by-line source code
    auth-bridge.ts     # Frontend → extension auth relay
  popup/               # Commit UI (ASK_BEFORE_COMMIT mode)
  shared/
    storage.ts         # chrome.storage + apiRequest + token refresh
    submissionStateManager.ts  # Fingerprint dedupe state machine
    authManager.ts
    messages.ts

shared/src/            # @leetsync/shared — Submission, SyncMode, types
docs/                  # Specs (only if changing architecture/API)
```

## Local run

```bat
setup.bat    # once
run.bat      # backend :8000 + frontend :5173
cd extension && npm run build   # load extension/dist in Chrome
```

Env: `backend/.env` (secrets), `frontend/.env` (`VITE_API_URL`), extension uses `VITE_API_URL` + `VITE_FRONTEND_URL` at build time.

## Core data flow

1. **Extension** detects Accepted on leetcode.com → `SUBMISSION_DETECTED` → background
2. **ASK_BEFORE_COMMIT**: stores `pendingSubmission`, notifies, popup commit → `POST /sync`
3. **AUTO_COMMIT**: syncs immediately
4. **Backend** `SyncService.sync_submission` → GitHub put_file (solution + README) → SyncHistory
5. **Analytics** rebuilt from successful SyncHistory on `GET /analytics` (not incremental-only)
6. **Auth**: GitHub OAuth → JWT; extension gets tokens via `/auth/extension` + auth-bridge content script

## Key conventions

- API prefix: `/api/v1`
- JSON: camelCase on wire (`problemNumber`, `repositoryId`); Pydantic aliases in schemas
- Frontend `client.ts` normalizes snake_case fallback
- Extension fingerprint: `problemSlug + runtime + memory + language` (not submissionTime)
- Source code: extract via Monaco `getValue()` or `.view-line` joined with `\n`
- Do not commit `.env` files
- Minimize diff scope; match existing patterns; no drive-by refactors

## Important files by task

| Task | Files |
|------|--------|
| Sync/commit fails | `extension/src/background/index.ts`, `backend/app/schemas/sync.py`, `backend/app/services/sync_service.py` |
| Wrong dashboard stats | `backend/app/services/analytics_service.py`, `frontend/src/pages/Dashboard/DashboardPage.tsx` |
| Repo selection | `frontend/src/pages/Settings/SettingsPage.tsx`, `backend/app/services/repository_service.py` |
| Extension UI | `extension/src/popup/` |
| OAuth/auth | `backend/app/routers/auth.py`, `frontend/src/hooks/useAuth.tsx`, `extension/src/content/auth-bridge.ts` |
| GitHub API | `backend/app/services/github_service.py` |

## Tests

```bash
cd backend && python -m pytest tests/ -q
cd frontend && npm run build
cd extension && npm run build
```

## Deployment

See `sv.md` (live) and `readme.md` (overview). Backend: Railway. Frontend: Vercel. Extension: build with prod env → Chrome Web Store or unpacked.

## Do NOT load unless needed

- `docs/` (long specs)
- `node_modules/`, `dist/`, `*.db`
- Lock files unless dependency change
- Full git history
