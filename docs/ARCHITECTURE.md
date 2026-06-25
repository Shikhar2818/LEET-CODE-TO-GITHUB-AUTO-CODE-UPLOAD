# LeetSync - System Architecture

# Overview

LeetSync follows a modular client-server architecture.

The project consists of five major components:

1. Browser Extension
2. Backend API
3. GitHub API
4. Database
5. Dashboard

Each component has a single responsibility and communicates only through well-defined APIs.

---

# High-Level Architecture

```text
                User
                  │
                  ▼
        Solves Problem on LeetCode
                  │
                  ▼
         Browser Extension (Manifest V3)
                  │
          Detects Accepted Submission
                  │
                  ▼
          Extracts Submission Details
                  │
                  ▼
        HTTPS Request (JWT Auth)
                  │
                  ▼
            FastAPI Backend
                  │
        ┌─────────┴─────────┐
        │                   │
        ▼                   ▼
 PostgreSQL Database    GitHub REST API
        │                   │
        ▼                   ▼
 Sync History        Commit Solution Files
        │
        ▼
 Return Success Response
        │
        ▼
 Browser Extension Notification
        │
        ▼
 React Dashboard Updates
```

---

# Component Responsibilities

## 1. Browser Extension

Purpose:

The extension is responsible for monitoring LeetCode and detecting successful submissions.

Responsibilities:

* Detect Accepted status.
* Extract:

  * Problem title
  * Problem number
  * Difficulty
  * Programming language
  * Runtime
  * Memory
  * Code
  * Submission timestamp
  * Problem URL
* Authenticate user.
* Send data securely to backend.
* Display notifications.
* Queue requests if offline.

The extension must never communicate directly with GitHub.

---

## 2. Backend

Purpose:

Acts as the secure middle layer between the extension and GitHub.

Responsibilities:

* Authenticate users.
* Verify JWT.
* Validate incoming data.
* Store sync history.
* Handle retries.
* Create GitHub commits.
* Generate README content.
* Return success/failure responses.

No browser-specific logic belongs here.

---

## 3. GitHub API

Purpose:

Persist user solutions.

Responsibilities:

* Create repository (optional).
* Create folders.
* Upload solution files.
* Update existing files.
* Commit changes.
* Preserve repository history.

The backend is the only component allowed to call GitHub.

---

## 4. Database

Purpose:

Store application data.

Stores:

Users

Repositories

Sync history

Settings

OAuth information

Error logs

Future analytics

No source code should be stored permanently unless the user explicitly enables backup.

---

## 5. Dashboard

Purpose:

Provide insights into coding progress.

Displays:

* Total solved
* Easy / Medium / Hard counts
* Sync history
* GitHub repository
* Commit history
* Coding streak
* Language usage
* Analytics
* Settings

The dashboard never communicates directly with GitHub.

It communicates only with the backend.

---

# Data Flow

## Initial Login

User

↓

Dashboard

↓

GitHub OAuth

↓

Backend

↓

Store encrypted access token

↓

Return JWT

↓

Extension stores JWT securely

---

## Accepted Submission

User submits solution.

↓

LeetCode returns Accepted.

↓

Extension detects success.

↓

Extension extracts metadata.

↓

Extension sends JSON to backend.

↓

Backend validates request.

↓

Backend generates README.

↓

Backend commits files to GitHub.

↓

GitHub returns commit SHA.

↓

Backend stores sync history.

↓

Backend returns success.

↓

Extension displays notification.

---

# Authentication Flow

User logs in once using GitHub OAuth.

↓

GitHub returns authorization code.

↓

Backend exchanges code for access token.

↓

Backend encrypts token.

↓

Backend issues JWT.

↓

Extension and dashboard use JWT.

↓

GitHub access token never reaches frontend code.

---

# Repository Structure

Users may choose one of two repository layouts.

Layout A

```text
Easy/
Medium/
Hard/
```

Layout B

```text
0001-Two-Sum/
    solution.cpp
    README.md

0002-Add-Two-Numbers/
    solution.py
    README.md
```

The chosen layout should remain consistent for future commits.

---

# Deployment Architecture

Development

```text
Extension
      │
      ▼
http://localhost:8000
      │
      ▼
GitHub API
```

Production

```text
Extension
      │
      ▼
https://api.leetsync.app
      │
      ├─────────────► PostgreSQL
      │
      └─────────────► GitHub REST API
```

Dashboard

```text
User

↓

https://app.leetsync.app

↓

Backend API
```

---

# Security Architecture

* GitHub OAuth only.
* No Personal Access Tokens.
* HTTPS only.
* JWT authentication.
* Encrypted OAuth tokens.
* Input validation.
* Rate limiting.
* CORS protection.
* CSRF protection where applicable.
* Secrets stored only on the backend.

---

# Scalability

The architecture should support:

* Thousands of users.
* Multiple repositories per user.
* Multiple programming languages.
* Additional coding platforms in the future.

Future platforms:

* Codeforces
* AtCoder
* HackerRank
* CodeChef

These should be added by implementing new platform modules without changing the existing architecture.

---

# Design Principles

* Modular architecture.
* Clear separation of concerns.
* API-first design.
* Stateless backend.
* Secure by default.
* Extensible without major refactoring.
* Independent deployment of extension, backend, and dashboard.

GitHub Synchronization Flow
User submits solution

↓

LeetCode evaluates submission

↓

Accepted appears

↓

Browser Extension detects Accepted

↓

Extract submission metadata

↓

Check Sync Mode

──────────────

If Ask Before Commit

↓

Display confirmation popup

↓

User clicks Commit

↓

Send request to Backend

──────────────

If Auto Commit

↓

Immediately send request to Backend

↓

Backend validates request

↓

GitHub API

↓

Repository updated

↓

Return success

↓

Display notification