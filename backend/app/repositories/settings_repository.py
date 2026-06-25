"""Settings data access."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import UserSettings


class SettingsRepository:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_for_user(self, user_id: str) -> UserSettings | None:
        result = await self._session.execute(select(UserSettings).where(UserSettings.user_id == user_id))
        return result.scalar_one_or_none()

    async def create(self, settings: UserSettings) -> UserSettings:
        self._session.add(settings)
        await self._session.flush()
        return settings

    async def update(self, settings: UserSettings) -> UserSettings:
        await self._session.flush()
        return settings
