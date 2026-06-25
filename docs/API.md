# LeetSync REST API Specification

Base URL (development): `http://localhost:8000/api/v1`
Base URL (production): `https://api.leetsync.app/api/v1`

All authenticated endpoints require `Authorization: Bearer <access_token>`.

User identity is always derived from the JWT. Clients must not send `userId` in request bodies.

---

## Health

### `GET /health`

Public health check.

**Response 200**
```json
{
  "status": "ok",
  "version": "1.0.0",
  "environment": "development"
}
```

---

## Authentication

### `GET /auth/github`

Returns GitHub OAuth authorization URL.

**Query**
- `redirect_uri` (optional) — frontend callback path

**Response 200**
```json
{
  "authorizationUrl": "https://github.com/login/oauth/authorize?..."
}
```

### `GET /auth/github/callback`

OAuth callback. Exchanges code for tokens.

**Query**
- `code` (required)
- `state` (required)

**Response 200**
```json
{
  "accessToken": "jwt...",
  "refreshToken": "refresh...",
  "expiresIn": 1800,
  "user": {
    "id": "uuid",
    "githubId": "12345",
    "username": "octocat",
    "email": "octocat@github.com",
    "displayName": "The Octocat",
    "avatarUrl": "https://..."
  }
}
```

### `POST /auth/refresh`

**Body**
```json
{ "refreshToken": "..." }
```

**Response 200** — same shape as callback (new access + refresh tokens)

### `POST /auth/logout`

Revokes refresh token.

**Response 204**

### `GET /auth/me`

Returns current authenticated user.

**Response 200** — user object

---

## Repositories

### `GET /repositories`

Lists user's GitHub repositories (proxied via backend).

**Response 200**
```json
{
  "repositories": [
    {
      "id": "uuid",
      "owner": "octocat",
      "name": "leetcode-solutions",
      "defaultBranch": "main",
      "isPrivate": false
    }
  ]
}
```

### `POST /repositories`

Link or create a repository.

**Body**
```json
{
  "owner": "octocat",
  "name": "leetcode-solutions",
  "defaultBranch": "main",
  "repositoryLayout": "ProblemFolders",
  "isPrivate": false,
  "createNew": false
}
```

**Response 201** — repository object

### `GET /repositories/active`

Returns the user's active linked repository.

**Response 200** — repository object or `null`

### `PATCH /repositories/{repository_id}`

Update branch or layout.

---

## Synchronization

### `POST /sync`

Submit an accepted LeetCode submission for GitHub sync.

**Body**
```json
{
  "problemNumber": 1,
  "title": "Two Sum",
  "difficulty": "Easy",
  "language": "Python",
  "runtime": "45 ms",
  "memory": "14.2 MB",
  "submissionTime": "2026-06-26T10:00:00Z",
  "url": "https://leetcode.com/problems/two-sum/",
  "sourceCode": "class Solution: ...",
  "tags": ["Array", "Hash Table"],
  "repositoryId": "uuid",
  "repositoryBranch": "main",
  "extensionVersion": "1.0.0",
  "clientVersion": "1.0.0"
}
```

**Response 200**
```json
{
  "success": true,
  "resultType": "Success",
  "commitSha": "abc123",
  "commitUrl": "https://github.com/...",
  "executionTime": 1.2,
  "errorMessage": null
}
```

### `GET /sync/history`

**Query**: `limit`, `offset`, `status`

**Response 200** — paginated sync history list

### `POST /sync/{sync_id}/retry`

Retry a failed sync.

---

## Settings

### `GET /settings`

**Response 200**
```json
{
  "theme": "system",
  "notificationsEnabled": true,
  "syncMode": "ASK_BEFORE_COMMIT",
  "repositoryLayout": "ProblemFolders",
  "defaultBranch": "main",
  "timezone": "UTC",
  "language": "en"
}
```

### `PATCH /settings`

**Body** — partial settings update

---

## Analytics

### `GET /analytics`

**Response 200**
```json
{
  "totalSolved": 42,
  "easySolved": 20,
  "mediumSolved": 18,
  "hardSolved": 4,
  "currentStreak": 5,
  "longestStreak": 12,
  "weeklyStreak": 3,
  "averageRuntime": 52.3,
  "averageMemory": 15.1,
  "languagesUsed": { "Python": 30, "C++": 12 },
  "monthlyProgress": { "2026-06": 15 }
}
```

### `GET /analytics/contributions`

Returns GitHub contribution data (proxied).

---

## Notifications

### `GET /notifications`

**Response 200** — notification list

### `PATCH /notifications/{id}/read`

Mark notification as read.

---

## Error Responses

All errors follow:

```json
{
  "error": "error_code",
  "message": "Human-readable message",
  "details": {}
}
```

Common status codes: `400`, `401`, `403`, `404`, `422`, `429`, `500`
