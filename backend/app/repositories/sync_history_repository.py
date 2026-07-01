"""Sync history data access."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import SyncHistory, SyncStatus


class SyncHistoryRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, sync_id: str) -> SyncHistory | None:
        result = await self._session.execute(select(SyncHistory).where(SyncHistory.id == sync_id))
        return result.scalar_one_or_none()

    async def create(self, record: SyncHistory) -> SyncHistory:
        self._session.add(record)
        await self._session.flush()
        return record

    async def update(self, record: SyncHistory) -> SyncHistory:
        await self._session.flush()
        return record

    async def list_for_user(
        self,
        user_id: str,
        *,
        limit: int = 20,
        offset: int = 0,
        status: SyncStatus | None = None,
    ) -> tuple[list[SyncHistory], int]:
        query = select(SyncHistory).where(SyncHistory.user_id == user_id)
        count_query = select(func.count()).select_from(SyncHistory).where(SyncHistory.user_id == user_id)

        if status:
            query = query.where(SyncHistory.status == status)
            count_query = count_query.where(SyncHistory.status == status)

        query = query.order_by(SyncHistory.created_at.desc()).limit(limit).offset(offset)

        items = list((await self._session.execute(query)).scalars().all())
        total = (await self._session.execute(count_query)).scalar_one()
        return items, total

    async def list_successful_for_analytics(self, user_id: str) -> list[SyncHistory]:
        result = await self._session.execute(
            select(SyncHistory)
            .where(
                SyncHistory.user_id == user_id,
                SyncHistory.status == SyncStatus.COMPLETED,
                SyncHistory.result_type.in_(["Success", "Updated"]),
            )
            .order_by(SyncHistory.completed_at.asc(), SyncHistory.created_at.asc())
        )
        return list(result.scalars().all())

    async def find_completed(
        self,
        user_id: str,
        repository_id: str,
        problem_number: int,
        language: str,
    ) -> SyncHistory | None:
        result = await self._session.execute(
            select(SyncHistory)
            .where(
                SyncHistory.user_id == user_id,
                SyncHistory.repository_id == repository_id,
                SyncHistory.problem_number == problem_number,
                SyncHistory.language == language,
                SyncHistory.status == SyncStatus.COMPLETED,
            )
            .order_by(SyncHistory.created_at.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()
