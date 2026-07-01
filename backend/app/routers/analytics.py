"""Analytics routes."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.dependencies import get_analytics_service, get_auth_service, get_current_user_id
from app.schemas.analytics import AnalyticsResponse, ContributionsResponse
from app.services.analytics_service import AnalyticsService
from app.services.auth_service import AuthService

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("", response_model=AnalyticsResponse, response_model_by_alias=True)
async def get_analytics(
    service: Annotated[AnalyticsService, Depends(get_analytics_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
) -> AnalyticsResponse:
    return await service.get_analytics(user_id)


@router.get("/contributions", response_model=ContributionsResponse)
async def get_contributions(
    analytics: Annotated[AnalyticsService, Depends(get_analytics_service)],
    auth: Annotated[AuthService, Depends(get_auth_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
) -> ContributionsResponse:
    user = await auth.get_current_user(user_id)
    return await analytics.get_contributions(user_id, user.username)
