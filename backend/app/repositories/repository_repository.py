"""Repository data access."""

from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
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

    async def get_by_user_owner_name(
        self, user_id: str, owner: str, name: str
    ) -> Repository | None:
        result = await self._session.execute(
            select(Repository).where(
                Repository.user_id == user_id,
                Repository.repository_owner == owner,
                Repository.repository_name == name,
            )
        )
        return result.scalar_one_or_none()

    async def create_or_get(self, repository: Repository) -> tuple[Repository, bool]:
        existing = await self.get_by_user_owner_name(
            repository.user_id,
            repository.repository_owner,
            repository.repository_name,
        )
        if existing:
            return existing, False
        await self.create(repository)
        return repository, True

    async def list_for_user(self, user_id: str) -> list[Repository]:
        result = await self._session.execute(
            select(Repository).where(Repository.user_id == user_id).order_by(Repository.created_at.desc())
        )
        return list(result.scalars().all())

    async def create(self, repository: Repository) -> Repository:
        await self.deactivate_all_for_user(repository.user_id)
        repository.is_active = True
        self._session.add(repository)
        await self._session.flush()
        return repository

    async def deactivate_all_for_user(self, user_id: str) -> None:
        await self._session.execute(
            update(Repository)
            .where(Repository.user_id == user_id)
            .values(is_active=False)
        )

    async def update(self, repository: Repository) -> Repository:
        repository.updated_at = datetime.now(timezone.utc)
        await self._session.flush()
        return repository
