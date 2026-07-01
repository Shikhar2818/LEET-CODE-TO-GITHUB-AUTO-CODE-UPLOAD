"""Synchronization schemas."""

from datetime import datetime, timezone

from pydantic import BaseModel, Field, field_validator

from app.models import Difficulty, SyncStatus


class SyncRequest(BaseModel):
    problem_number: int = Field(alias="problemNumber", default=0)
    title: str = Field(min_length=1, max_length=512)
    difficulty: Difficulty
    language: str = Field(min_length=1, max_length=64)
    runtime: str | None = None
    memory: str | None = None
    submission_time: datetime = Field(alias="submissionTime")

    @field_validator("submission_time", mode="before")
    @classmethod
    def parse_submission_time(cls, value: object) -> datetime:
        if isinstance(value, datetime):
            return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return datetime.now(timezone.utc)
            try:
                parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
                return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
            except ValueError:
                pass
        return datetime.now(timezone.utc)

    url: str = Field(min_length=1, max_length=1024)
    source_code: str = Field(alias="sourceCode", min_length=1)
    tags: list[str] = Field(default_factory=list)

    # Allows popup "editable commit message" in ASK_BEFORE_COMMIT mode.
    commit_message: str | None = Field(default=None, alias="commitMessage", max_length=256)

    repository_id: str = Field(alias="repositoryId")
    repository_branch: str = Field(alias="repositoryBranch", default="main")
    extension_version: str | None = Field(default=None, alias="extensionVersion")
    client_version: str | None = Field(default=None, alias="clientVersion")

    model_config = {"populate_by_name": True}

    @field_validator("language")
    @classmethod
    def normalize_language(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Language cannot be empty")
        return cleaned[:64]

    @field_validator("source_code")
    @classmethod
    def validate_source_code(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Source code cannot be empty")
        return value


class SyncResponse(BaseModel):
    success: bool
    result_type: str = Field(alias="resultType")
    commit_sha: str | None = Field(default=None, alias="commitSha")
    commit_url: str | None = Field(default=None, alias="commitUrl")
    execution_time: float = Field(alias="executionTime")
    error_message: str | None = Field(default=None, alias="errorMessage")

    model_config = {"populate_by_name": True}


class SyncHistoryResponse(BaseModel):
    id: str
    problem_number: int = Field(alias="problemNumber")
    problem_title: str = Field(alias="problemTitle")
    difficulty: Difficulty
    language: str
    runtime: str | None = None
    memory: str | None = None
    commit_sha: str | None = Field(default=None, alias="commitSha")
    status: SyncStatus
    result_type: str | None = Field(default=None, alias="resultType")
    created_at: datetime = Field(alias="createdAt")
    completed_at: datetime | None = Field(default=None, alias="completedAt")
    error_message: str | None = Field(default=None, alias="errorMessage")
    repository_id: str = Field(alias="repositoryId")

    model_config = {"populate_by_name": True, "from_attributes": True}
