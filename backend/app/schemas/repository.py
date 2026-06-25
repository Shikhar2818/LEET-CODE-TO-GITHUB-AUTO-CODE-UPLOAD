"""Repository schemas."""

from pydantic import BaseModel, Field

from app.models import RepositoryLayout


class RepositoryResponse(BaseModel):
    id: str
    owner: str
    name: str
    default_branch: str = Field(alias="defaultBranch")
    repository_layout: RepositoryLayout = Field(alias="repositoryLayout")
    is_private: bool = Field(alias="isPrivate")
    is_active: bool = Field(alias="isActive", default=True)

    model_config = {"populate_by_name": True, "from_attributes": True}


class GitHubRepositoryItem(BaseModel):
    owner: str
    name: str
    default_branch: str = Field(alias="defaultBranch")
    is_private: bool = Field(alias="isPrivate")

    model_config = {"populate_by_name": True}


class RepositoryListResponse(BaseModel):
    repositories: list[GitHubRepositoryItem]


class CreateRepositoryRequest(BaseModel):
    owner: str
    name: str
    default_branch: str = Field(default="main", alias="defaultBranch")
    repository_layout: RepositoryLayout = Field(
        default=RepositoryLayout.PROBLEM_FOLDERS, alias="repositoryLayout"
    )
    is_private: bool = Field(default=False, alias="isPrivate")
    create_new: bool = Field(default=False, alias="createNew")

    model_config = {"populate_by_name": True}


class UpdateRepositoryRequest(BaseModel):
    default_branch: str | None = Field(default=None, alias="defaultBranch")
    repository_layout: RepositoryLayout | None = Field(default=None, alias="repositoryLayout")
    is_active: bool | None = Field(default=None, alias="isActive")

    model_config = {"populate_by_name": True}
