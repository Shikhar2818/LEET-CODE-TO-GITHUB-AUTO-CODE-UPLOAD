"""User repository."""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import User, UserStatus


class UserRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, user_id: str) -> User | None:
        result = await self._session.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def get_by_github_id(self, github_id: str) -> User | None:
        result = await self._session.execute(select(User).where(User.github_id == github_id))
        return result.scalar_one_or_none()

    async def create(self, user: User) -> User:
        self._session.add(user)
        await self._session.flush()
        return user

    async def update(self, user: User) -> User:
        user.updated_at = datetime.now(timezone.utc)
        await self._session.flush()
        return user

    async def update_refresh_token(self, user: User, refresh_hash: str | None) -> User:
        user.refresh_token_hash = refresh_hash
        return await self.update(user)

    async def deactivate(self, user: User) -> User:
        user.status = UserStatus.INACTIVE
        user.refresh_token_hash = None
        return await self.update(user)
