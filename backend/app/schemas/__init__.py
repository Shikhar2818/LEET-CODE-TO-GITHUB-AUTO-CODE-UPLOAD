"""Pydantic schemas."""

from app.schemas.analytics import AnalyticsResponse, ContributionsResponse
from app.schemas.auth import AuthResponse, GitHubAuthUrlResponse, RefreshTokenRequest, TokenUserResponse
from app.schemas.common import ErrorResponse, HealthResponse, PaginatedResponse
from app.schemas.notification import NotificationResponse
from app.schemas.repository import (
    CreateRepositoryRequest,
    RepositoryListResponse,
    RepositoryResponse,
    UpdateRepositoryRequest,
)
from app.schemas.settings import SettingsResponse, UpdateSettingsRequest
from app.schemas.sync import SyncHistoryResponse, SyncRequest, SyncResponse

__all__ = [
    "AnalyticsResponse",
    "AuthResponse",
    "ContributionsResponse",
    "CreateRepositoryRequest",
    "ErrorResponse",
    "GitHubAuthUrlResponse",
    "HealthResponse",
    "NotificationResponse",
    "PaginatedResponse",
    "RefreshTokenRequest",
    "RepositoryListResponse",
    "RepositoryResponse",
    "SettingsResponse",
    "SyncHistoryResponse",
    "SyncRequest",
    "SyncResponse",
    "TokenUserResponse",
    "UpdateRepositoryRequest",
    "UpdateSettingsRequest",
]
