"""Settings management service."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import UserSettings
from app.repositories.settings_repository import SettingsRepository
from app.schemas.settings import SettingsResponse, UpdateSettingsRequest


class SettingsService:
    def __init__(self, session: AsyncSession) -> None:
        self._repo = SettingsRepository(session)

    async def get_settings(self, user_id: str) -> SettingsResponse:
        settings = await self._repo.get_for_user(user_id)
        if not settings:
            settings = UserSettings(user_id=user_id)
            settings = await self._repo.create(settings)
        return SettingsResponse.model_validate(settings)

    async def update_settings(self, user_id: str, request: UpdateSettingsRequest) -> SettingsResponse:
        settings = await self._repo.get_for_user(user_id)
        if not settings:
            settings = UserSettings(user_id=user_id)
            settings = await self._repo.create(settings)

        updates = request.model_dump(exclude_none=True, by_alias=False)
        for key, value in updates.items():
            setattr(settings, key, value)

        updated = await self._repo.update(settings)
        return SettingsResponse.model_validate(updated)
