"""Notification schemas."""

from datetime import datetime

from pydantic import BaseModel, Field

from app.models import NotificationType


class NotificationResponse(BaseModel):
    id: str
    title: str
    message: str
    type: NotificationType
    read: bool
    created_at: datetime = Field(alias="timestamp")

    model_config = {"populate_by_name": True, "from_attributes": True}
