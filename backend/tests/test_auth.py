"""Tests for authentication routes."""

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from unittest.mock import AsyncMock

from app.main import app
from app.dependencies import get_github_service
from app.config import get_settings


@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

@pytest.mark.asyncio
async def test_github_callback_success(client, monkeypatch):
    # 1. Get the OAuth service instance used by the application
    github_service = get_github_service(get_settings())

    # 2. Mock GitHub API methods
    mock_exchange = AsyncMock(return_value={"access_token": "mock_github_token"})
    mock_profile = AsyncMock(return_value={
        "id": 123456,
        "login": "testuser",
        "email": "testuser@example.com",
        "name": "Test User",
        "avatar_url": "https://avatar.url/testuser",
    })
    mock_emails = AsyncMock(return_value=[
        {"email": "testuser@example.com", "primary": True, "verified": True}
    ])

    monkeypatch.setattr(github_service, "exchange_code", mock_exchange)
    monkeypatch.setattr(github_service, "get_user_profile", mock_profile)
    monkeypatch.setattr(github_service, "get_user_emails", mock_emails)

    # 3. Get OAuth authorization URL to register a valid state
    url_response = await client.get("/api/v1/auth/github")
    assert url_response.status_code == 200
    url_data = url_response.json()
    auth_url = url_data["authorizationUrl"]
    
    # Extract state from authorizationUrl
    from urllib.parse import urlparse, parse_qs
    parsed_url = urlparse(auth_url)
    state = parse_qs(parsed_url.query)["state"][0]
    
    # 4. Call the callback with the correct state
    response = await client.get(f"/api/v1/auth/github/callback?code=mock_code&state={state}")
    
    # Verify response
    assert response.status_code == 200
    data = response.json()
    assert "accessToken" in data
    assert "refreshToken" in data
    assert data["user"]["username"] == "testuser"
    assert data["user"]["email"] == "testuser@example.com"
    assert data["user"]["displayName"] == "Test User"
    assert data["user"]["avatarUrl"] == "https://avatar.url/testuser"

    # Verify that the mocked methods were called with the correct parameters
    mock_exchange.assert_called_once_with("mock_code", "http://localhost:5173/auth/callback")
    mock_profile.assert_called_once_with("mock_github_token")
    mock_emails.assert_called_once_with("mock_github_token")
