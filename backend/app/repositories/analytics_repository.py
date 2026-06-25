"""Analytics data access."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Analytics


class AnalyticsRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_for_user(self, user_id: str) -> Analytics | None:
        result = await self._session.execute(select(Analytics).where(Analytics.user_id == user_id))
        return result.scalar_one_or_none()

    async def create(self, analytics: Analytics) -> Analytics:
        self._session.add(analytics)
        await self._session.flush()
        return analytics

    async def update(self, analytics: Analytics) -> Analytics:
        await self._session.flush()
        return analytics
