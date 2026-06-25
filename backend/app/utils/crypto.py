"""Token encryption utilities."""

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken

from app.exceptions import AppError


def _derive_fernet_key(raw_key: str) -> bytes:
    digest = hashlib.sha256(raw_key.encode("utf-8")).digest()
    return base64.urlsafe_b64encode(digest)


class TokenEncryptor:
    def __init__(self, encryption_key: str) -> None:
        self._fernet = Fernet(_derive_fernet_key(encryption_key))

    def encrypt(self, plaintext: str) -> str:
        return self._fernet.encrypt(plaintext.encode("utf-8")).decode("utf-8")

    def decrypt(self, ciphertext: str) -> str:
        try:
            return self._fernet.decrypt(ciphertext.encode("utf-8")).decode("utf-8")
        except InvalidToken as exc:
            raise AppError("Failed to decrypt token", "decryption_error", 500) from exc


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
