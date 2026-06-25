"""Authentication schemas."""

from pydantic import BaseModel, Field


class GitHubAuthUrlResponse(BaseModel):
    authorization_url: str = Field(alias="authorizationUrl")

    model_config = {"populate_by_name": True}


class TokenUserResponse(BaseModel):
    id: str
    github_id: str = Field(alias="githubId")
    username: str
    email: str | None = None
    display_name: str | None = Field(default=None, alias="displayName")
    avatar_url: str | None = Field(default=None, alias="avatarUrl")

    model_config = {"populate_by_name": True, "from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str = Field(alias="accessToken")
    refresh_token: str = Field(alias="refreshToken")
    expires_in: int = Field(alias="expiresIn")
    user: TokenUserResponse

    model_config = {"populate_by_name": True}


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(alias="refreshToken")

    model_config = {"populate_by_name": True}
