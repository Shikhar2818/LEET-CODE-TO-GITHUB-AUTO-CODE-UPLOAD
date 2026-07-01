import asyncio
import os

# Use a separate test database to avoid wiping the dev database
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test.db"

import pytest

from app.database import Base, engine
from app import models  # noqa: F401  # ensure models are registered


@pytest.fixture(scope="session", autouse=True)
def create_test_tables():
    async def _reset():
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.drop_all)
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(_reset())
