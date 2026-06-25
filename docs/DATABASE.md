# LeetSync Database Design

---

# Purpose

This document defines the database schema used by LeetSync.

The database stores user accounts, synchronization history, settings, analytics, repositories, and application metadata.

The database must never permanently store user source code unless the user explicitly enables backup history.

---

# Database

Primary Database

PostgreSQL

Development Database

SQLite

ORM

SQLAlchemy

Migration Tool

Alembic

---

# Entity Relationship Diagram

Users

↓

Repositories

↓

Sync History

↓

Settings

↓

Notifications

↓

Analytics

---

# Table: Users

Purpose

Stores authenticated users.

Columns

id (UUID)

github_id

github_username

github_email

display_name

avatar_url

encrypted_access_token

refresh_token

created_at

updated_at

last_login

status

Indexes

github_id

github_username

email

---

# Table: Repositories

Purpose

Stores repository preferences.

Columns

id

user_id

repository_name

repository_owner

default_branch

repository_layout

is_private

created_at

updated_at

Relationships

Many repositories belong to one user.

---

# Table: SyncHistory

Purpose

Stores every synchronization attempt.

Columns

id

user_id

repository_id

problem_number

problem_title

difficulty

language

runtime

memory

commit_sha

commit_message

status

created_at

completed_at

error_message

Relationships

Belongs to User

Belongs to Repository

---

# Table: Settings

Purpose

Stores user preferences.

Columns

id

user_id

theme

notifications_enabled

sync_mode

repository_layout

default_branch

dashboard_layout

timezone

language

created_at

updated_at

---

# Table: Notifications

Purpose

Stores notification history.

Columns

id

user_id

title

message

type

read

created_at

---

# Table: Analytics

Purpose

Stores aggregated statistics.

Columns

id

user_id

total_solved

easy_count

medium_count

hard_count

current_streak

longest_streak

favorite_language

average_runtime

average_memory

last_updated

---

# Table: RetryQueue

Purpose

Stores failed synchronizations.

Columns

id

user_id

payload

retry_count

last_attempt

next_retry

status

created_at

---

# Relationships

One User

↓

Many Repositories

↓

Many Sync Records

↓

Many Notifications

↓

One Settings Record

↓

One Analytics Record

---

# Indexes

Users

github_id

github_username

Repositories

user_id

repository_name

SyncHistory

problem_number

status

created_at

Notifications

user_id

created_at

Analytics

user_id

---

# Constraints

GitHub username must be unique.

Repository name must not be empty.

JWT cannot be stored in database.

GitHub Access Token must always be encrypted.

Repository Layout must be one of:

EasyMediumHard

or

ProblemFolders

Difficulty values

Easy

Medium

Hard

Language values

C++

Python

Java

JavaScript

TypeScript

Go

Rust

C#

Kotlin

Swift

Other

---

# Security

Encrypt OAuth Access Tokens.

Never store plain tokens.

Never store passwords.

Never expose database IDs.

Use UUIDs externally.

Soft delete where appropriate.

---

# Backup Strategy

Daily database backup.

Weekly encrypted archive.

Restore support.

Automatic migration.

---

# Future Tables

Contest History

AI Explanations

Code Review

Organizations

Teams

Activity Feed

Cloud Sync

Multiple Platform Accounts

API Keys

Usage Metrics

These tables should be added without changing the existing schema.


sync_mode

Values

ASK_BEFORE_COMMIT

AUTO_COMMIT