# LeetSync

Automatically synchronize accepted LeetCode submissions to GitHub.

## Architecture

| Component | Stack | Purpose |
|-----------|-------|---------|
| `frontend/` | React 19, Vite, Tailwind, shadcn/ui | Dashboard, OAuth UI, analytics |
| `backend/` | FastAPI, SQLAlchemy, Alembic | API, GitHub OAuth, sync engine |
| `extension/` | Manifest V3, TypeScript | LeetCode detection & sync |
| `shared/` | TypeScript | Domain types shared across clients |
| `docker/` | Docker Compose | Local & production containers |

## Quick Start

### Prerequisites

- Node.js 22+
- Python 3.12+
- GitHub OAuth App ([create one](https://github.com/settings/developers))

### Setup

```powershell
# Install all dependencies
.\scripts\setup.ps1

# Copy and configure environment
copy backend\.env.example backend\.env
# Set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, JWT_SECRET, ENCRYPTION_KEY
```

### Run locally

```powershell
.\scripts\dev.ps1
```

- Dashboard: http://localhost:5173
- API: http://localhost:8000/api/v1/health
- API docs: http://localhost:8000/docs

### Load the extension

```powershell
cd extension
npm run build
```

Load `extension/dist` as an unpacked extension in Chrome (`chrome://extensions`).

Connect the extension via the popup → **Connect Account** (opens dashboard auth bridge).

## Documentation

All specifications live in [`docs/`](./docs/):

- [`docs/product.md`](./docs/product.md) — Product vision
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System design
- [`docs/API.md`](./docs/API.md) — REST API reference
- [`docs/FEATURES.md`](./docs/FEATURES.md) — Feature phases
- [`docs/PROJECT_STATE.md`](./docs/PROJECT_STATE.md) — Implementation status

## Deployment

### Backend (Railway)

Uses `railway.toml` and `docker/backend.Dockerfile`. Set environment variables from `backend/.env.example`.

### Frontend (Vercel)

Deploy the `frontend/` directory. Set `VITE_API_URL` to your production API.

### Extension

Build with production env:

```bash
VITE_API_URL=https://api.leetsync.app/api/v1 VITE_FRONTEND_URL=https://app.leetsync.app npm run build
```

## Testing

```powershell
cd backend && pytest tests/ -q
cd frontend && npm run build
cd extension && npm run build
```

## License

MIT
