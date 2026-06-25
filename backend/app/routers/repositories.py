"""Repository routes."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.dependencies import get_current_user_id, get_repository_service
from app.schemas.repository import (
    CreateRepositoryRequest,
    RepositoryListResponse,
    RepositoryResponse,
    UpdateRepositoryRequest,
)
from app.services.repository_service import RepositoryService

router = APIRouter(prefix="/repositories", tags=["repositories"])


@router.get("", response_model=RepositoryListResponse)
async def list_repositories(
    service: Annotated[RepositoryService, Depends(get_repository_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
) -> RepositoryListResponse:
    return await service.list_github_repositories(user_id)


@router.post("", response_model=RepositoryResponse, status_code=201)
async def link_repository(
    service: Annotated[RepositoryService, Depends(get_repository_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
    body: CreateRepositoryRequest,
) -> RepositoryResponse:
    return await service.create_or_link(user_id, body)


@router.get("/active", response_model=RepositoryResponse | None)
async def get_active_repository(
    service: Annotated[RepositoryService, Depends(get_repository_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
) -> RepositoryResponse | None:
    return await service.get_active(user_id)


@router.patch("/{repository_id}", response_model=RepositoryResponse)
async def update_repository(
    service: Annotated[RepositoryService, Depends(get_repository_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
    repository_id: str,
    body: UpdateRepositoryRequest,
) -> RepositoryResponse:
    return await service.update(user_id, repository_id, body)


@router.get("/{repository_id}/latest-commit")
async def get_latest_commit(
    service: Annotated[RepositoryService, Depends(get_repository_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
    repository_id: str,
) -> dict | None:
    return await service.get_latest_commit(user_id, repository_id)
