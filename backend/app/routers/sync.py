"""Synchronization routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.dependencies import get_current_user_id, get_sync_service
from app.exceptions import SyncError
from app.models import SyncStatus
from app.schemas.common import PaginatedResponse
from app.schemas.sync import SyncHistoryResponse, SyncRequest, SyncResponse
from app.services.sync_service import SyncService

router = APIRouter(prefix="/sync", tags=["sync"])


@router.post("", response_model=SyncResponse)
async def sync_submission(
    service: Annotated[SyncService, Depends(get_sync_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
    body: SyncRequest,
) -> SyncResponse:
    try:
        return await service.sync_submission(user_id, body)
    except SyncError as exc:
        return SyncResponse(
            success=False,
            resultType=exc.details.get("resultType", "Failed"),
            commitSha=None,
            commitUrl=None,
            executionTime=0,
            errorMessage=exc.message,
        )


@router.get("/history", response_model=PaginatedResponse[SyncHistoryResponse])
async def sync_history(
    service: Annotated[SyncService, Depends(get_sync_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    status: SyncStatus | None = Query(default=None),
) -> PaginatedResponse[SyncHistoryResponse]:
    items, total = await service.get_history(user_id, limit=limit, offset=offset, status=status)
    return PaginatedResponse(items=items, total=total, limit=limit, offset=offset)
