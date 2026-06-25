"""Notification routes."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.dependencies import get_current_user_id
from app.repositories.notification_repository import NotificationRepository
from app.schemas.notification import NotificationResponse
from app.database import get_db
from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationResponse])
async def list_notifications(
    user_id: Annotated[str, Depends(get_current_user_id)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> list[NotificationResponse]:
    repo = NotificationRepository(session)
    items = await repo.list_for_user(user_id)
    return [NotificationResponse.model_validate(n) for n in items]


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
async def mark_read(
    notification_id: str,
    user_id: Annotated[str, Depends(get_current_user_id)],
    session: Annotated[AsyncSession, Depends(get_db)],
) -> NotificationResponse:
    from app.exceptions import NotFoundError

    repo = NotificationRepository(session)
    notification = await repo.get_by_id(notification_id)
    if not notification or notification.user_id != user_id:
        raise NotFoundError("Notification not found")
    notification.read = True
    await repo.update(notification)
    return NotificationResponse.model_validate(notification)
