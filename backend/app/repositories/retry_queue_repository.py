"""Retry queue data access."""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import RetryQueue, RetryStatus


class RetryQueueRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create(self, item: RetryQueue) -> RetryQueue:
        self._session.add(item)
        await self._session.flush()
        return item

    async def get_pending(self, limit: int = 10) -> list[RetryQueue]:
        now = datetime.now(timezone.utc)
        result = await self._session.execute(
            select(RetryQueue)
            .where(
                RetryQueue.status == RetryStatus.PENDING,
                (RetryQueue.next_retry.is_(None)) | (RetryQueue.next_retry <= now),
            )
            .order_by(RetryQueue.created_at.asc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def update(self, item: RetryQueue) -> RetryQueue:
        await self._session.flush()
        return item
