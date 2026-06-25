"""Application configuration."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_env: Literal["development", "staging", "production"] = "development"
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    app_version: str = "1.0.0"
    api_prefix: str = "/api/v1"

    database_url: str = "sqlite+aiosqlite:///./leetsync.db"

    jwt_secret: str = Field(default="change-me-in-production-use-32-chars-min")
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 30
    jwt_refresh_token_expire_days: int = 7

    github_client_id: str = ""
    github_client_secret: str = ""
    github_oauth_redirect_uri: str = "http://localhost:5173/auth/callback"
    github_api_base: str = "https://api.github.com"

    encryption_key: str = Field(default="")

    cors_origins: str = "http://localhost:5173,chrome-extension://"
    frontend_url: str = "http://localhost:5173"

    log_level: str = "INFO"
    rate_limit_requests: int = 100
    rate_limit_window_seconds: int = 60

    sync_max_retries: int = 5
    sync_retry_base_delay_seconds: int = 2

    @field_validator("encryption_key", mode="before")
    @classmethod
    def default_encryption_key(cls, value: str, info) -> str:
        if value:
            return value
        jwt_secret = info.data.get("jwt_secret", "change-me-in-production-use-32-chars-min")
        return jwt_secret[:32].ljust(32, "0")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_development(self) -> bool:
        return self.app_env == "development"


@lru_cache
def get_settings() -> Settings:
    return Settings()
