# LeetSync — Go Live Guide (Site + Extension)

Step-by-step guide to deploy the **backend**, **frontend dashboard**, and **Chrome extension** for real users.

Replace example URLs with your own:

| Service | Example URL |
|---------|-------------|
| Frontend (dashboard) | `https://app.yourdomain.com` |
| Backend (API) | `https://api.yourdomain.com` |

---

## Overview

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│  Extension  │────▶│   Backend    │────▶│   GitHub    │
│  (Chrome)   │     │  (Railway)   │     │             │
└──────┬──────┘     └──────┬───────┘     └─────────────┘
       │                   │
       └───────────────────┼──────────▶┌─────────────┐
                           │           │  Frontend   │
                           └──────────▶│  (Vercel)   │
                                       └─────────────┘
```

**Order:** Backend → Frontend → GitHub OAuth update → Extension build → Chrome Web Store (or personal install)

---

## Part 1 — Backend (Railway)

### 1.1 Create Railway project

1. Sign up at [railway.app](https://railway.app)
2. **New Project** → **Deploy from GitHub repo** (connect this repository)
3. Railway reads `railway.toml` and builds with `docker/backend.Dockerfile`

### 1.2 Add PostgreSQL (recommended for production)

1. In Railway project → **+ New** → **Database** → **PostgreSQL**
2. Copy the `DATABASE_URL` (Railway provides a `postgres://` URL)
3. Convert for SQLAlchemy async if needed:

   ```
   postgres://user:pass@host:5432/railway
   → postgresql+asyncpg://user:pass@host:5432/railway
   ```

   Install driver: add `asyncpg` to `backend/requirements.txt` if not present, or use Railway’s SQLite only for small personal use:

   ```
   DATABASE_URL=sqlite+aiosqlite:///./leetsync.db
   ```

### 1.3 Set environment variables

In Railway → your service → **Variables**, set:

| Variable | Value |
|----------|--------|
| `APP_ENV` | `production` |
| `DATABASE_URL` | PostgreSQL or SQLite URL |
| `JWT_SECRET` | Random 32+ char secret |
| `ENCRYPTION_KEY` | Different random 32+ char secret |
| `GITHUB_CLIENT_ID` | From GitHub OAuth app (step 2) |
| `GITHUB_CLIENT_SECRET` | From GitHub OAuth app |
| `GITHUB_OAUTH_REDIRECT_URI` | `https://app.yourdomain.com/auth/callback` |
| `FRONTEND_URL` | `https://app.yourdomain.com` |
| `CORS_ORIGINS` | `https://app.yourdomain.com,chrome-extension://YOUR_EXTENSION_ID` |
| `LOG_LEVEL` | `INFO` |

Generate secrets:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### 1.4 Deploy & get API URL

1. Deploy the service
2. **Settings** → **Networking** → **Generate domain** (e.g. `your-api.up.railway.app`)
3. Verify: `https://your-api.up.railway.app/api/v1/health` → `{"status":"ok",...}`

Optional custom domain: point `api.yourdomain.com` CNAME to Railway.

---

## Part 2 — Frontend (Vercel)

### 2.1 Import project

1. Sign up at [vercel.com](https://vercel.com)
2. **Add New Project** → import GitHub repo
3. **Root Directory:** `frontend`
4. Framework: **Vite** (auto-detected)

### 2.2 Environment variables

| Variable | Value |
|----------|--------|
| `VITE_API_URL` | `https://your-api.up.railway.app/api/v1` |

(or `https://api.yourdomain.com/api/v1` if using custom domain)

### 2.3 Deploy

1. Click **Deploy**
2. Vercel gives a URL like `your-app.vercel.app`
3. Optional: add custom domain `app.yourdomain.com` in Vercel → **Domains**

### 2.4 Verify

- Open `https://app.yourdomain.com`
- Login with GitHub should redirect to OAuth and back to `/auth/callback`

---

## Part 3 — GitHub OAuth App (production)

1. [GitHub → Settings → Developer settings → OAuth Apps](https://github.com/settings/developers)
2. Create (or edit) your OAuth app:

| Field | Value |
|-------|--------|
| Application name | LeetSync |
| Homepage URL | `https://app.yourdomain.com` |
| Authorization callback URL | `https://app.yourdomain.com/auth/callback` |

3. Copy **Client ID** and generate **Client Secret** → put in Railway env vars
4. Update Railway `GITHUB_OAUTH_REDIRECT_URI` and `FRONTEND_URL` to match exactly

---

## Part 4 — Extension (production build)

The extension bakes in API and frontend URLs at **build time**.

### 4.1 Build with production URLs

```powershell
cd extension

$env:VITE_API_URL="https://your-api.up.railway.app/api/v1"
$env:VITE_FRONTEND_URL="https://app.yourdomain.com"
npm run build
```

Linux/macOS:

```bash
cd extension
VITE_API_URL=https://your-api.up.railway.app/api/v1 \
VITE_FRONTEND_URL=https://app.yourdomain.com \
npm run build
```

Output: `extension/dist/`

### 4.2 Get extension ID (for CORS)

**Option A — Load unpacked first (personal use)**

1. `chrome://extensions` → Developer mode → **Load unpacked** → `extension/dist`
2. Copy the **Extension ID** (32-char string)
3. Add to Railway `CORS_ORIGINS`:

   ```
   https://app.yourdomain.com,chrome-extension://YOUR_EXTENSION_ID
   ```

4. Redeploy backend (or restart) so CORS picks up the new origin

**Option B — Chrome Web Store**

After publishing, use the store-assigned extension ID the same way in `CORS_ORIGINS`.

### 4.3 Connect extension to live dashboard

1. Install/load the extension
2. Popup → **Connect Account** (opens `https://app.yourdomain.com/auth/extension`)
3. Log in with GitHub if needed
4. Settings in dashboard → select/create GitHub repo
5. Test on leetcode.com

---

## Part 5 — Publish extension (Chrome Web Store)

For **public** distribution (optional; skip if only you use it).

### 5.1 One-time setup

1. [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) — pay one-time $5 fee
2. Prepare assets:
   - Icon 128×128 (in `extension/public/icons/`)
   - Screenshots (1280×800 or 640×400)
   - Short description + detailed description

### 5.2 Zip the build

```powershell
cd extension\dist
Compress-Archive -Path * -DestinationPath ..\leetsync-extension.zip
```

Ensure `manifest.json` is at the root of the zip.

### 5.3 Upload

1. Developer Dashboard → **New item** → upload `leetsync-extension.zip`
2. Fill listing details, privacy policy URL (required if you handle user data)
3. **Privacy:** extension stores auth tokens locally; backend stores GitHub tokens encrypted — disclose in policy
4. Submit for review (can take days)

### 5.4 After approval

1. Note the **public extension ID**
2. Update Railway `CORS_ORIGINS` with `chrome-extension://STORE_EXTENSION_ID`
3. Users install from Chrome Web Store link

---

## Part 6 — Post-deploy checklist

- [ ] `GET /api/v1/health` returns ok on production API
- [ ] Dashboard login works (GitHub OAuth callback)
- [ ] Settings → link repository works
- [ ] Extension popup shows **Connected**
- [ ] Accepted LeetCode submission syncs to GitHub
- [ ] Dashboard stats update after sync
- [ ] `CORS_ORIGINS` includes frontend URL + `chrome-extension://` ID

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Dashboard shows 0 stats | Refresh dashboard; analytics rebuild from sync history on load |
| Extension "Not connected" | Re-open Connect Account; check `VITE_FRONTEND_URL` at build time |
| API 401 / session expired | Re-login; check JWT secrets unchanged on Railway |
| CORS errors | Add exact frontend URL and `chrome-extension://ID` to `CORS_ORIGINS` |
| OAuth redirect mismatch | GitHub callback URL must exactly match `GITHUB_OAUTH_REDIRECT_URI` |
| Sync validation failed | Rebuild extension; ensure repo linked in Settings |
| Code one line on GitHub | Rebuild extension (Monaco line extraction fix) |

---

## Quick reference — all production URLs

```env
# Railway (backend)
GITHUB_OAUTH_REDIRECT_URI=https://app.yourdomain.com/auth/callback
FRONTEND_URL=https://app.yourdomain.com
CORS_ORIGINS=https://app.yourdomain.com,chrome-extension://abcdefghijklmnopqrstuvwxyzabcdef

# Vercel (frontend)
VITE_API_URL=https://api.yourdomain.com/api/v1

# Extension build
VITE_API_URL=https://api.yourdomain.com/api/v1
VITE_FRONTEND_URL=https://app.yourdomain.com
```

---

## Personal use only (no Web Store)

1. Deploy backend + frontend (Parts 1–3)
2. Build extension with prod env (Part 4.1)
3. Load unpacked in Chrome (Part 4.2)
4. Share nothing — only your browser gets the extension

This is enough for solo use without Chrome Web Store review.
