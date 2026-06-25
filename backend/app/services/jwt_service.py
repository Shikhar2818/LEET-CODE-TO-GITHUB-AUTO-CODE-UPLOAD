"""JWT token creation and validation."""

import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt

from app.config import Settings
from app.exceptions import UnauthorizedError
from app.utils.crypto import hash_token


class JWTService:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def create_access_token(self, user_id: str, extra: dict[str, Any] | None = None) -> str:
        expire = datetime.now(timezone.utc) + timedelta(
            minutes=self._settings.jwt_access_token_expire_minutes
        )
        payload = {"sub": user_id, "type": "access", "exp": expire}
        if extra:
            payload.update(extra)
        return jwt.encode(payload, self._settings.jwt_secret, algorithm=self._settings.jwt_algorithm)

    def create_refresh_token(self) -> tuple[str, str]:
        raw = secrets.token_urlsafe(48)
        return raw, hash_token(raw)

    def decode_access_token(self, token: str) -> str:
        try:
            payload = jwt.decode(
                token,
                self._settings.jwt_secret,
                algorithms=[self._settings.jwt_algorithm],
            )
        except JWTError as exc:
            raise UnauthorizedError("Invalid or expired access token") from exc

        if payload.get("type") != "access":
            raise UnauthorizedError("Invalid token type")

        user_id = payload.get("sub")
        if not user_id:
            raise UnauthorizedError("Invalid token payload")
        return str(user_id)

    @property
    def access_token_expires_in(self) -> int:
        return self._settings.jwt_access_token_expire_minutes * 60
