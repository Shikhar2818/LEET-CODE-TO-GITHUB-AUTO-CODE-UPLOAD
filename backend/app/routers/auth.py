"""Authentication routes."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response

from app.dependencies import get_auth_service, get_current_user_id
from app.schemas.auth import AuthResponse, GitHubAuthUrlResponse, RefreshTokenRequest, TokenUserResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/github", response_model=GitHubAuthUrlResponse)
async def github_auth_url(
    auth: Annotated[AuthService, Depends(get_auth_service)],
    redirect_uri: str | None = Query(default=None),
) -> GitHubAuthUrlResponse:
    return GitHubAuthUrlResponse(authorizationUrl=auth.get_authorization_url(redirect_uri))


@router.get("/github/callback", response_model=AuthResponse)
async def github_callback(
    auth: Annotated[AuthService, Depends(get_auth_service)],
    code: str = Query(...),
    state: str = Query(...),
) -> AuthResponse:
    return await auth.handle_callback(code, state)


@router.post("/refresh", response_model=AuthResponse)
async def refresh_token(
    auth: Annotated[AuthService, Depends(get_auth_service)],
    body: RefreshTokenRequest,
) -> AuthResponse:
    return await auth.refresh_tokens(body.refresh_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    auth: Annotated[AuthService, Depends(get_auth_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
) -> Response:
    await auth.logout(user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=TokenUserResponse)
async def get_me(
    auth: Annotated[AuthService, Depends(get_auth_service)],
    user_id: Annotated[str, Depends(get_current_user_id)],
) -> TokenUserResponse:
    return await auth.get_current_user(user_id)
