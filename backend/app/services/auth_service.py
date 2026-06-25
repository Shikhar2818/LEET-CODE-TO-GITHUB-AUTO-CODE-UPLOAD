"""Authentication service."""

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.exceptions import UnauthorizedError, ValidationError
from app.models import Analytics, User, UserSettings, UserStatus
from app.repositories.analytics_repository import AnalyticsRepository
from app.repositories.settings_repository import SettingsRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthResponse, TokenUserResponse
from app.services.github_service import GitHubService
from app.services.jwt_service import JWTService
from app.utils.crypto import TokenEncryptor, hash_token


class AuthService:
    def __init__(
        self,
        session: AsyncSession,
        settings: Settings,
        github: GitHubService,
        jwt: JWTService,
        encryptor: TokenEncryptor,
    ) -> None:
        self._session = session
        self._settings = settings
        self._github = github
        self._jwt = jwt
        self._encryptor = encryptor
        self._users = UserRepository(session)
        self._settings_repo = SettingsRepository(session)
        self._analytics_repo = AnalyticsRepository(session)

    def get_authorization_url(self, redirect_uri: str | None = None) -> str:
        url, _ = self._github.create_authorization_url(redirect_uri)
        return url

    async def handle_callback(self, code: str, state: str) -> AuthResponse:
        redirect_uri = self._github.validate_state(state)
        token_data = await self._github.exchange_code(code, redirect_uri)
        access_token = token_data["access_token"]

        profile = await self._github.get_user_profile(access_token)
        emails = await self._github.get_user_emails(access_token)
        primary_email = next((e["email"] for e in emails if e.get("primary")), None)

        github_id = str(profile["id"])
        user = await self._users.get_by_github_id(github_id)

        encrypted = self._encryptor.encrypt(access_token)
        now = datetime.now(timezone.utc)

        if user:
            user.encrypted_access_token = encrypted
            user.github_username = profile["login"]
            user.github_email = primary_email or profile.get("email")
            user.display_name = profile.get("name")
            user.avatar_url = profile.get("avatar_url")
            user.last_login = now
            user.status = UserStatus.ACTIVE
            await self._users.update(user)
        else:
            user = User(
                github_id=github_id,
                github_username=profile["login"],
                github_email=primary_email or profile.get("email"),
                display_name=profile.get("name"),
                avatar_url=profile.get("avatar_url"),
                encrypted_access_token=encrypted,
                last_login=now,
            )
            await self._users.create(user)
            await self._settings_repo.create(UserSettings(user_id=user.id))
            await self._analytics_repo.create(Analytics(user_id=user.id))

        refresh_raw, refresh_hash = self._jwt.create_refresh_token()
        await self._users.update_refresh_token(user, refresh_hash)

        access_jwt = self._jwt.create_access_token(user.id)
        return AuthResponse(
            accessToken=access_jwt,
            refreshToken=refresh_raw,
            expiresIn=self._jwt.access_token_expires_in,
            user=self._to_user_response(user),
        )

    async def refresh_tokens(self, refresh_token: str) -> AuthResponse:
        refresh_hash = hash_token(refresh_token)
        user = await self._find_user_by_refresh_hash(refresh_hash)
        if not user:
            raise UnauthorizedError("Invalid refresh token")

        refresh_raw, new_hash = self._jwt.create_refresh_token()
        await self._users.update_refresh_token(user, new_hash)

        access_jwt = self._jwt.create_access_token(user.id)
        return AuthResponse(
            accessToken=access_jwt,
            refreshToken=refresh_raw,
            expiresIn=self._jwt.access_token_expires_in,
            user=self._to_user_response(user),
        )

    async def logout(self, user_id: str) -> None:
        user = await self._users.get_by_id(user_id)
        if user:
            await self._users.update_refresh_token(user, None)

    async def get_current_user(self, user_id: str) -> TokenUserResponse:
        user = await self._users.get_by_id(user_id)
        if not user or user.status != UserStatus.ACTIVE:
            raise UnauthorizedError("User not found or inactive")
        return self._to_user_response(user)

    async def get_github_access_token(self, user_id: str) -> str:
        user = await self._users.get_by_id(user_id)
        if not user:
            raise UnauthorizedError("User not found")
        return self._encryptor.decrypt(user.encrypted_access_token)

    async def _find_user_by_refresh_hash(self, refresh_hash: str) -> User | None:
        from sqlalchemy import select

        result = await self._session.execute(
            select(User).where(User.refresh_token_hash == refresh_hash, User.status == UserStatus.ACTIVE)
        )
        return result.scalar_one_or_none()

    @staticmethod
    def _to_user_response(user: User) -> TokenUserResponse:
        return TokenUserResponse(
            id=user.id,
            githubId=user.github_id,
            username=user.github_username,
            email=user.github_email,
            displayName=user.display_name,
            avatarUrl=user.avatar_url,
        )
