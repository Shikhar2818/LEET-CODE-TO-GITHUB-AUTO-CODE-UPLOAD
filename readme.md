# LeetSync

Automatically sync your **accepted LeetCode submissions** to a **GitHub repository** — with a dashboard for analytics, history, and settings.

```
LeetCode (extension)  →  FastAPI backend  →  GitHub
                              ↓
                     React dashboard (analytics, settings)
```

## Features

- Detects accepted submissions on leetcode.com (Chrome extension)
- **Ask before commit** or **auto commit** sync modes
- Commits solution file + README to your linked GitHub repo
- Dashboard: solved counts, difficulty breakdown, languages, streaks, sync history
- GitHub OAuth login; extension connects via dashboard auth bridge

## Tech stack

| Folder | Stack | Role |
|--------|-------|------|
| `backend/` | FastAPI, SQLAlchemy, SQLite/Postgres | REST API, OAuth, GitHub sync |
| `frontend/` | React 19, Vite, Tailwind, shadcn/ui | Dashboard & settings |
| `extension/` | Chrome MV3, TypeScript, CRXJS | LeetCode detection & popup |
| `shared/` | TypeScript | Shared types (`@leetsync/shared`) |
| `docker/` | Docker Compose | Optional containerized dev/prod |

## Prerequisites

- **Node.js 22+**
- **Python 3.12+**
- **Chrome** (for the extension)
- A **[GitHub OAuth App](https://github.com/settings/developers)** (Client ID + Secret)

## Quick start (Windows)

### 1. Install dependencies

Double-click **`setup.bat`** or run:

```powershell
.\scripts\setup.ps1
```

### 2. Configure environment

```powershell
copy backend\.env.example backend\.env
```

Edit `backend/.env` — required values:

| Variable | Description |
|----------|-------------|
| `GITHUB_CLIENT_ID` | OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | OAuth app secret |
| `JWT_SECRET` | Random string (32+ chars) |
| `ENCRYPTION_KEY` | Random string (32+ chars) |
| `GITHUB_OAUTH_REDIRECT_URI` | `http://localhost:5173/auth/callback` |

Optional frontend env (`frontend/.env`):

```
VITE_API_URL=http://localhost:8000/api/v1
```

Generate secrets:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### 3. GitHub OAuth app (local)

Create an OAuth app at [github.com/settings/developers](https://github.com/settings/developers):

- **Homepage URL:** `http://localhost:5173`
- **Callback URL:** `http://localhost:5173/auth/callback`

### 4. Run the app

Double-click **`run.bat`** or:

```powershell
.\scripts\dev.ps1
```

| Service | URL |
|---------|-----|
| Dashboard | http://localhost:5173 |
| API health | http://localhost:8000/api/v1/health |
| API docs | http://localhost:8000/docs |

### 5. Build & load the extension

```powershell
cd extension
npm run build
```

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select `extension/dist`
4. Open extension popup → **Connect Account** (logs in via dashboard)
5. In **Settings**, link a GitHub repository
6. Solve a LeetCode problem → commit from popup (or auto-sync)

## Project structure

```
├── backend/          # FastAPI API
├── frontend/         # React dashboard
├── extension/        # Chrome extension
├── shared/           # Shared TypeScript types
├── docker/           # Dockerfiles & compose
├── scripts/          # setup.ps1, dev.ps1
├── docs/             # Architecture & API specs
├── run.bat           # Start dev servers
├── setup.bat         # Install all deps
├── cursor.md         # AI agent context (for Cursor)
└── sv.md             # Live deployment guide
```

## Sync modes

| Mode | Behavior |
|------|----------|
| `ASK_BEFORE_COMMIT` | Notification + popup; you edit commit message and confirm |
| `AUTO_COMMIT` | Syncs immediately after acceptance |

Change in dashboard **Settings → Sync Behavior**.

## Testing

```powershell
cd backend; python -m pytest tests/ -q
cd frontend; npm run build
cd extension; npm run build
```

## Documentation

| Doc | Contents |
|-----|----------|
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | System design |
| [docs/API.md](./docs/API.md) | REST API reference |
| [docs/DATA_FLOW.md](./docs/DATA_FLOW.md) | End-to-end flows |
| [docs/FEATURES.md](./docs/FEATURES.md) | Feature roadmap |
| [cursor.md](./cursor.md) | Concise codebase map for AI assistants |
| [sv.md](./sv.md) | **Deploy extension + site live** |

## Deployment (production)

| Component | Platform | Config |
|-----------|----------|--------|
| Backend | [Railway](https://railway.app) | `railway.toml`, `docker/backend.Dockerfile` |
| Frontend | [Vercel](https://vercel.com) | `frontend/vercel.json` |
| Extension | Chrome Web Store | Build with production `VITE_*` URLs |

Full step-by-step instructions: **[sv.md](./sv.md)**

## License

MIT
