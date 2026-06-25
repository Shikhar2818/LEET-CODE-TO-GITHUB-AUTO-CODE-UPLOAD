"""Retry queue processing with exponential backoff."""

import json
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.logging_config import get_logger
from app.models import RetryQueue, RetryStatus
from app.repositories.retry_queue_repository import RetryQueueRepository
from app.schemas.sync import SyncRequest
from app.services.sync_service import SyncService

logger = get_logger(__name__)


class RetryService:
    def __init__(self, session: AsyncSession, settings: Settings, sync: SyncService) -> None:
        self._session = session
        self._settings = settings
        self._sync = sync
        self._retry = RetryQueueRepository(session)

    async def enqueue(self, user_id: str, request: SyncRequest, sync_history_id: str | None = None) -> RetryQueue:
        item = RetryQueue(
            user_id=user_id,
            sync_history_id=sync_history_id,
            payload=request.model_dump_json(by_alias=True),
            retry_count=0,
            next_retry=datetime.now(timezone.utc),
            status=RetryStatus.PENDING,
        )
        return await self._retry.create(item)

    async def process_pending(self) -> int:
        pending = await self._retry.get_pending(limit=20)
        processed = 0
        for item in pending:
            if item.retry_count >= self._settings.sync_max_retries:
                item.status = RetryStatus.FAILED
                await self._retry.update(item)
                continue

            item.status = RetryStatus.PROCESSING
            item.last_attempt = datetime.now(timezone.utc)
            await self._retry.update(item)

            try:
                request = SyncRequest.model_validate(json.loads(item.payload))
                await self._sync.sync_submission(item.user_id, request)
                item.status = RetryStatus.COMPLETED
                processed += 1
            except Exception as exc:
                logger.warning("Retry failed for queue item %s: %s", item.id, exc)
                item.retry_count += 1
                delay = self._settings.sync_retry_base_delay_seconds * (2 ** item.retry_count)
                item.next_retry = datetime.now(timezone.utc) + timedelta(seconds=delay)
                item.status = RetryStatus.PENDING

            await self._retry.update(item)

        return processed
