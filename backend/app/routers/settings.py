"""Settings routes."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.dependencies import get_current_user_id, get_settings_service
from app.schemas.settings import SettingsResponse, UpdateSettingsRequest
from app.services.settings_service import SettingsService

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("", response_model=SettingsResponse)
async def get_settings(
    service: Annotated[SettingsService, Depends(get_settings_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
) -> SettingsResponse:
    return await service.get_settings(user_id)


@router.patch("", response_model=SettingsResponse)
async def update_settings(
    service: Annotated[SettingsService, Depends(get_settings_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
    body: UpdateSettingsRequest,
) -> SettingsResponse:
    return await service.update_settings(user_id, body)
