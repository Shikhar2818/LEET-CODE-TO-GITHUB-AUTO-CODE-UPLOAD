"""Repository data access."""

from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Repository


class RepositoryRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, repository_id: str) -> Repository | None:
        result = await self._session.execute(select(Repository).where(Repository.id == repository_id))
        return result.scalar_one_or_none()

    async def get_active_for_user(self, user_id: str) -> Repository | None:
        result = await self._session.execute(
            select(Repository).where(Repository.user_id == user_id, Repository.is_active.is_(True))
        )
        return result.scalar_one_or_none()

    async def list_for_user(self, user_id: str) -> list[Repository]:
        result = await self._session.execute(
            select(Repository).where(Repository.user_id == user_id).order_by(Repository.created_at.desc())
        )
        return list(result.scalars().all())

    async def create(self, repository: Repository) -> Repository:
        await self._session.execute(
            update(Repository)
            .where(Repository.user_id == repository.user_id)
            .values(is_active=False)
        )
        repository.is_active = True
        self._session.add(repository)
        await self._session.flush()
        return repository

    async def update(self, repository: Repository) -> Repository:
        repository.updated_at = datetime.now(timezone.utc)
        await self._session.flush()
        return repository
