"""Application-specific exceptions."""

from typing import Any


class AppError(Exception):
    def __init__(
        self,
        message: str,
        error_code: str = "internal_error",
        status_code: int = 500,
        details: dict[str, Any] | None = None,
    ) -> None:
        self.message = message
        self.error_code = error_code
        self.status_code = status_code
        self.details = details or {}
        super().__init__(message)


class NotFoundError(AppError):
    def __init__(self, message: str = "Resource not found") -> None:
        super().__init__(message, "not_found", 404)


class UnauthorizedError(AppError):
    def __init__(self, message: str = "Unauthorized") -> None:
        super().__init__(message, "unauthorized", 401)


class ForbiddenError(AppError):
    def __init__(self, message: str = "Forbidden") -> None:
        super().__init__(message, "forbidden", 403)


class ValidationError(AppError):
    def __init__(self, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__(message, "validation_error", 422, details)


class RateLimitError(AppError):
    def __init__(self, message: str = "Rate limit exceeded") -> None:
        super().__init__(message, "rate_limited", 429)


class GitHubError(AppError):
    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message, "github_error", status_code)


class SyncError(AppError):
    def __init__(self, message: str, result_type: str = "Failed") -> None:
        super().__init__(message, "sync_error", 400, {"resultType": result_type})
