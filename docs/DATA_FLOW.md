# LeetSync - Data Flow Specification

---

# Purpose

This document defines how data moves through the entire LeetSync ecosystem.

Every component should follow these flows exactly.

No component may bypass another component unless explicitly specified.

---

# System Components

The system contains five major components.

1. Browser Extension
2. Dashboard
3. Backend API
4. PostgreSQL Database
5. GitHub REST API

---

# Flow 1 — User Login

User opens Dashboard

↓

Clicks Login with GitHub

↓

Frontend redirects user to GitHub OAuth

↓

GitHub authenticates user

↓

GitHub returns Authorization Code

↓

Backend exchanges Authorization Code for Access Token

↓

Backend encrypts token

↓

Backend stores token

↓

Backend generates JWT

↓

JWT returned to Frontend

↓

JWT securely stored

↓

Dashboard redirects user to Home

---

# Flow 2 — Repository Selection

Dashboard requests repository list

↓

Backend requests repositories from GitHub

↓

GitHub returns repositories

↓

Backend returns repository list

↓

User selects repository

↓

Backend stores repository preference

↓

Repository linked to account

---

# Flow 3 — Accepted Submission

User presses Submit

↓

LeetCode evaluates code

↓

Accepted appears

↓

Browser Extension detects Accepted

↓

Extension extracts:

Problem Number

Problem Title

Difficulty

Language

Runtime

Memory

Submission Time

Problem URL

Source Code

Tags (if available)

↓

Extension builds JSON payload

↓

JWT attached

↓

HTTPS POST request

↓

Backend receives payload

↓

Backend validates request

↓

Backend checks repository configuration

↓

Backend generates README

↓

Backend creates commit

↓

GitHub returns Commit SHA

↓

Backend stores sync history

↓

Backend returns success

↓

Extension displays success notification

---

# Flow 4 — Duplicate Solution

Submission received

↓

Backend checks existing file

↓

File exists

↓

Compare hashes

↓

Code identical

↓

Skip commit

↓

Return Already Synced

---

# Flow 5 — Updated Solution

Submission received

↓

Existing solution found

↓

Hash differs

↓

Overwrite solution

↓

Create new commit

↓

Store revision

↓

Return Updated Successfully

---

# Flow 6 — Offline Mode

Submission detected

↓

Internet unavailable

↓

Store payload locally

↓

Retry queue starts

↓

Internet restored

↓

Queued submissions uploaded

↓

Queue cleared

---

# Flow 7 — Dashboard Statistics

Dashboard requests statistics

↓

Backend queries database

↓

Backend calculates totals

↓

Backend returns:

Total solved

Easy

Medium

Hard

Languages

Latest commits

Sync failures

Current streak

Longest streak

↓

Dashboard renders charts

---

# Flow 8 — Settings Update

User changes settings

↓

Dashboard sends PATCH request

↓

Backend validates

↓

Database updated

↓

Response returned

↓

Dashboard updates UI

---

# Flow 9 — Error Recovery

GitHub unavailable

↓

Backend retries

↓

Retry limit reached

↓

Store failed sync

↓

Notify Extension

↓

User clicks Retry

↓

Backend retries upload

---

# Flow 10 — Logout

User clicks Logout

↓

Frontend removes JWT

↓

Backend revokes refresh token

↓

Extension clears local data

↓

Session terminated

---

# Payload Structure

Every Accepted submission should contain:

Problem Number

Problem Title

Difficulty

Language

Runtime

Memory

Submission Timestamp

Problem URL

Source Code

Repository ID

Repository Branch

User ID

Extension Version

Client Version

---

# Security Flow

JWT required for every request.

GitHub Access Tokens remain on backend only.

HTTPS enforced.

No source code stored permanently unless user enables history.

---

# Performance Goals

Submission Detection < 500 ms

Payload Creation < 100 ms

Backend Validation < 300 ms

GitHub Commit < 2 seconds

Total Sync Time < 5 seconds

Dashboard Refresh < 1 second

---

# Future Flows

Support multiple coding platforms.

Support multiple repositories.

Support AI explanation generation.

Support synchronization to cloud storage.

Support organization repositories.

Support team workspaces.

These future flows must integrate without modifying existing data flow.
  
  Flow — Ask Before Commit

Accepted

↓

Extract metadata

↓

Display popup

↓

Commit

↓

Backend

↓

GitHub

↓

Success