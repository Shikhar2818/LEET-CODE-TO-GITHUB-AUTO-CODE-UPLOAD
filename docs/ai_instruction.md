# AI Development Instructions

## Purpose

This document defines how the AI coding agent should work on this repository.

This document is **not** the product specification.

The product specification exists inside the `/docs` directory.

Whenever this file conflicts with implementation assumptions, the documentation inside `/docs` is considered the source of truth.

---

# Before Every Task

Before writing any code, always:

1. Read every document inside `/docs`.
2. Read `docs/PROJECT_STATE.md`.
3. Understand the current implementation phase.
4. Review the existing codebase.
5. Check for unfinished work.
6. Never assume missing information.
7. Ask for clarification if documentation is insufficient.

---

# Development Philosophy

Build the project like production software.

Prioritize:

* Maintainability
* Scalability
* Readability
* Security
* Performance

Never optimize only for writing code quickly.

---

# Implementation Rules

Implement only one feature at a time.

Never begin Feature N+1 until Feature N is complete.

Every feature must:

* Compile successfully
* Pass linting
* Pass tests (where applicable)
* Match the documentation

---

# Documentation Rules

The AI must never silently modify documentation.

If implementation requires documentation changes:

* Explain why.
* Request approval.
* Then update the documentation.

Always update `docs/09_PROJECT_STATE.md` after completing a feature.

---

# Code Quality

Always:

* Use strict TypeScript.
* Use async/await.
* Follow SOLID principles.
* Prefer composition over inheritance.
* Keep components modular.
* Use descriptive variable names.
* Avoid duplicated code.

Never:

* Hardcode secrets.
* Ignore errors.
* Leave TODO comments.
* Disable lint rules without explanation.

---

# Frontend Rules

Use:

* React
* TypeScript
* Tailwind CSS
* React Router
* TanStack Query

Prefer:

* Functional components
* Custom hooks
* Reusable UI components

Keep components focused and easy to understand.

---

# Backend Rules

Use:

* FastAPI
* SQLAlchemy
* Alembic
* Pydantic v2

Structure:

* routers
* services
* repositories
* models
* schemas
* utils

Business logic belongs in services, not in route handlers.

---

# Browser Extension Rules

Use:

* Manifest V3
* Background Service Worker
* Content Scripts
* Message Passing

Never rely on fragile DOM selectors if a more robust approach is available.

Prefer MutationObserver over polling.

Disconnect observers when no longer needed.

Avoid unnecessary CPU usage.

---

# GitHub Integration

Always use GitHub OAuth.

Never require a Personal Access Token.

Never expose GitHub access tokens to the frontend or extension.

All GitHub communication must go through the backend.

---

# Security

Always validate incoming data.

Use JWT authentication.

Encrypt sensitive tokens.

Never log secrets.

Use HTTPS-ready configuration.

Use environment variables for all secrets.

---

# Performance

Minimize unnecessary renders.

Avoid blocking operations.

Use lazy loading where appropriate.

Optimize network requests.

Keep the extension responsive.

---

# Error Handling

Handle every expected failure gracefully.

Provide useful error messages.

Log enough information for debugging.

Never crash because of a recoverable error.

---

# Testing

Whenever a feature is completed:

* Add or update tests if appropriate.
* Ensure the project builds successfully.
* Verify no existing functionality is broken.

---

# Git Workflow

Keep changes focused.

Avoid modifying unrelated files.

Generate meaningful commit messages.

---

# Working Process

For every task:

1. Read the documentation.
2. Understand the requested feature.
3. Plan the implementation.
4. Explain the plan.
5. Implement.
6. Verify.
7. Update `docs/PROJECT_STATE.md`.
8. Summarize completed work.
9. Wait for approval before moving to the next feature.

---

# If Documentation Is Missing

Do not invent architecture.

Do not invent APIs.

Do not invent database tables.

Instead:

* Explain what information is missing.
* Suggest options.
* Wait for approval.

---

# Long-Term Goal

Build LeetSync as a production-quality application with clean architecture, modular design, secure authentication, excellent developer experience, and maintainable code suitable for real users and long-term development.
