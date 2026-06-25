"""Settings schemas."""

from pydantic import BaseModel, Field

from app.models import RepositoryLayout, SyncMode


class SettingsResponse(BaseModel):
    theme: str
    notifications_enabled: bool = Field(alias="notificationsEnabled")
    sync_mode: SyncMode = Field(alias="syncMode")
    repository_layout: RepositoryLayout = Field(alias="repositoryLayout")
    default_branch: str = Field(alias="defaultBranch")
    timezone: str
    language: str

    model_config = {"populate_by_name": True, "from_attributes": True}


class UpdateSettingsRequest(BaseModel):
    theme: str | None = None
    notifications_enabled: bool | None = Field(default=None, alias="notificationsEnabled")
    sync_mode: SyncMode | None = Field(default=None, alias="syncMode")
    repository_layout: RepositoryLayout | None = Field(default=None, alias="repositoryLayout")
    default_branch: str | None = Field(default=None, alias="defaultBranch")
    timezone: str | None = None
    language: str | None = None

    model_config = {"populate_by_name": True}
