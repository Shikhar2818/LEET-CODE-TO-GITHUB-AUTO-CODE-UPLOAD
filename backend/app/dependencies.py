"""FastAPI dependency injection."""

from collections.abc import AsyncGenerator
from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db
from app.exceptions import UnauthorizedError
from app.services.analytics_service import AnalyticsService
from app.services.auth_service import AuthService
from app.services.github_service import GitHubService
from app.services.jwt_service import JWTService
from app.services.readme_service import ReadmeService
from app.services.repository_service import RepositoryService
from app.services.retry_service import RetryService
from app.services.settings_service import SettingsService
from app.services.sync_service import SyncService
from app.utils.crypto import TokenEncryptor


def get_jwt_service(settings: Annotated[Settings, Depends(get_settings)]) -> JWTService:
    return JWTService(settings)


def get_encryptor(settings: Annotated[Settings, Depends(get_settings)]) -> TokenEncryptor:
    return TokenEncryptor(settings.encryption_key)


_github_service_instance: GitHubService | None = None


def get_github_service(settings: Annotated[Settings, Depends(get_settings)]) -> GitHubService:
    global _github_service_instance
    if _github_service_instance is None:
        _github_service_instance = GitHubService(settings)
    return _github_service_instance


def get_readme_service() -> ReadmeService:
    return ReadmeService()


async def get_auth_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    github: Annotated[GitHubService, Depends(get_github_service)],
    jwt: Annotated[JWTService, Depends(get_jwt_service)],
    encryptor: Annotated[TokenEncryptor, Depends(get_encryptor)],
) -> AuthService:
    return AuthService(session, settings, github, jwt, encryptor)


async def get_analytics_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    auth: Annotated[AuthService, Depends(get_auth_service)],
    github: Annotated[GitHubService, Depends(get_github_service)],
) -> AnalyticsService:
    return AnalyticsService(session, auth, github)


async def get_repository_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    auth: Annotated[AuthService, Depends(get_auth_service)],
    github: Annotated[GitHubService, Depends(get_github_service)],
) -> RepositoryService:
    return RepositoryService(session, auth, github)


async def get_settings_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SettingsService:
    return SettingsService(session)


async def get_sync_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    auth: Annotated[AuthService, Depends(get_auth_service)],
    github: Annotated[GitHubService, Depends(get_github_service)],
    readme: Annotated[ReadmeService, Depends(get_readme_service)],
    analytics: Annotated[AnalyticsService, Depends(get_analytics_service)],
) -> SyncService:
    return SyncService(session, auth, github, readme, analytics)


async def get_retry_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    sync: Annotated[SyncService, Depends(get_sync_service)],
) -> RetryService:
    return RetryService(session, settings, sync)


async def get_current_user_id(
    authorization: Annotated[str | None, Header()] = None,
    jwt: Annotated[JWTService, Depends(get_jwt_service)] = ...,
) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise UnauthorizedError("Missing or invalid authorization header")
    token = authorization.removeprefix("Bearer ").strip()
    return jwt.decode_access_token(token)
