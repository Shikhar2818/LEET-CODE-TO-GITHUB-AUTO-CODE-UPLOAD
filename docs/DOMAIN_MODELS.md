# LeetSync Domain Models

---

# Purpose

This document defines every core business object used throughout the system.

These models are independent of the database and independent of the REST API.

Every component (Backend, Frontend, Extension) should use the same conceptual models.

---

# Domain Model: User

Represents an authenticated GitHub user.

Properties

* id
* githubId
* username
* email
* displayName
* avatarUrl
* createdAt
* lastLogin
* repositories
* settings
* analytics

Responsibilities

* Authenticate with GitHub
* Own repositories
* Configure preferences
* View dashboard
* Trigger synchronization

---

# Domain Model: Repository

Represents a GitHub repository used for synchronization.

Properties

* id
* owner
* name
* branch
* visibility
* layout
* createdAt

Supported Layouts

Layout A

Easy/

Medium/

Hard/

Layout B

0001-Two-Sum/

solution.cpp

README.md

Responsibilities

* Store solutions
* Store README files
* Store commit history

---

# Domain Model: Submission

Represents one accepted LeetCode submission.

Properties

* problemNumber
* title
* difficulty
* language
* runtime
* memory
* submissionTime
* url
* sourceCode
* tags

Responsibilities

* Hold extracted submission data
* Generate README
* Generate commit payload

---

# Domain Model: SyncJob

Represents a synchronization request.

Properties

* id
* submission
* repository
* status
* retryCount
* startedAt
* completedAt
* commitSha

States

Queued

Processing

Completed

Failed

Cancelled

Responsibilities

* Upload files
* Retry failures
* Record history

---

# Domain Model: SyncResult

Represents the outcome of a synchronization.

Properties

* success
* commitSha
* commitUrl
* executionTime
* errorMessage

Possible Results

Success

Already Synced

Updated

Failed

Unauthorized

Rate Limited

---

# Domain Model: Analytics

Represents aggregated statistics.

Properties

* totalSolved
* easySolved
* mediumSolved
* hardSolved
* currentStreak
* longestStreak
* averageRuntime
* averageMemory
* languagesUsed
* monthlyProgress

Responsibilities

* Dashboard statistics
* Charts
* Reports

---

# Domain Model: Settings

Represents user preferences.

Properties

* syncMode
* notifications
* repositoryLayout
* defaultBranch
* theme
* language
* timezone

Responsibilities

* Control application behavior

---

# Domain Model: Notification

Represents a notification.

Properties

* title
* message
* type
* timestamp
* read

Types

Success

Warning

Error

Information

---

# Domain Model: Dashboard

Represents the data displayed on the dashboard.

Sections

Overview

Repository

Statistics

History

Charts

Settings

Notifications

---

# Domain Model: ExtensionState

Represents the browser extension state.

Properties

* loggedIn
* jwt
* repository
* pendingQueue
* extensionVersion

Responsibilities

* Detect Accepted submissions
* Queue uploads
* Retry uploads
* Display notifications

---

# Business Rules

A Submission cannot exist without an authenticated User.

A SyncJob always belongs to exactly one Submission.

A Repository belongs to exactly one User.

A User may have multiple Repositories.

A SyncJob may produce one SyncResult.

Analytics are generated from SyncHistory.

Settings belong to one User.

Notifications belong to one User.

---

# Lifecycle

User logs in

↓

Repository selected

↓

Submission detected

↓

Submission converted into SyncJob

↓

SyncJob processed

↓

SyncResult returned

↓

Analytics updated

↓

Dashboard refreshed

---

# Design Principles

* Every model has one responsibility.
* Domain models must remain independent of frameworks.
* Domain models must not depend on database implementation.
* Domain models must not contain UI logic.
* Domain models should be reusable across backend, frontend, and extension.


Inside

Settings

Add

syncMode

Possible Values

ASK_BEFORE_COMMIT

AUTO_COMMIT