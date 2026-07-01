import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from unittest.mock import AsyncMock
from datetime import datetime, timezone

from app.main import app
from app.config import get_settings
from app.dependencies import get_github_service
from app.schemas.repository import CreateRepositoryRequest
from app.models import RepositoryLayout, Difficulty
from app.exceptions import GitHubError


@pytest_asyncio.fixture()
async def client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


async def get_access_token(client: AsyncClient, monkeypatch) -> str:
    settings = get_settings()
    github_service = get_github_service(settings)

    mock_exchange = AsyncMock(return_value={"access_token": "mock_github_token"})
    mock_profile = AsyncMock(
        return_value={
            "id": 123456,
            "login": "testuser",
            "email": "testuser@example.com",
            "name": "Test User",
            "avatar_url": "https://avatar.url/testuser",
        }
    )
    mock_emails = AsyncMock(
        return_value=[{"email": "testuser@example.com", "primary": True, "verified": True}]
    )

    monkeypatch.setattr(github_service, "exchange_code", mock_exchange)
    monkeypatch.setattr(github_service, "get_user_profile", mock_profile)
    monkeypatch.setattr(github_service, "get_user_emails", mock_emails)

    url_response = await client.get("/api/v1/auth/github")
    assert url_response.status_code == 200
    auth_url = url_response.json()["authorizationUrl"]

    from urllib.parse import urlparse, parse_qs

    parsed_url = urlparse(auth_url)
    state = parse_qs(parsed_url.query)["state"][0]

    response = await client.get(f"/api/v1/auth/github/callback?code=mock_code&state={state}")
    assert response.status_code == 200
    return response.json()["accessToken"]


@pytest.mark.asyncio
async def test_e2e_leetcode_detection_popup_commit_dashboard(client, monkeypatch):
    settings = get_settings()
    github_service = get_github_service(settings)

    # OAuth (for jwt + user)
    access_token = await get_access_token(client, monkeypatch)

    # Mock GitHub operations used by repository linking and sync
    mock_create_repo = AsyncMock(
        return_value={
            "full_name": "testuser/testrepo",
            "name": "testrepo",
        }
    )
    mock_put_file = AsyncMock(return_value={"commit": {"sha": "abc123"}})
    mock_get_file = AsyncMock(return_value=None)
    # For "empty repo", GitHubService should treat 409 as "no commits" and return None.
    # Mocking return_value avoids bypassing GitHubService's 409->None handling.
    mock_get_latest_commit = AsyncMock(return_value=None)

    monkeypatch.setattr(github_service, "create_repository", mock_create_repo)
    monkeypatch.setattr(github_service, "put_file", mock_put_file)
    monkeypatch.setattr(github_service, "get_file", mock_get_file)
    monkeypatch.setattr(github_service, "get_latest_commit", mock_get_latest_commit)

    # Link repository (create_new)
    body = CreateRepositoryRequest(
        owner="testuser",
        name="testrepo",
        defaultBranch="main",
        repository_layout=RepositoryLayout.PROBLEM_FOLDERS,
        is_private=False,
        create_new=True,
    )

    link_resp = await client.post(
        "/api/v1/repositories",
        json=body.model_dump(by_alias=True),
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert link_resp.status_code in (200, 201)
    repo = link_resp.json()
    repository_id = repo["id"]

    # Simulate popup commit in Ask-Before-Commit mode:
    # LeetCode detection -> pendingSubmission stored -> Commit button -> POST /sync with commitMessage.
    sync_body = {
        "problemNumber": 1,
        "title": "Two Sum",
        "difficulty": Difficulty.EASY.value,
        "language": "Python",
        "runtime": None,
        "memory": None,
        "submissionTime": datetime.now(timezone.utc).isoformat(),
        "url": "https://leetcode.com/problems/two-sum/",
        "sourceCode": "class Solution:\n    def twoSum(self, nums, target):\n        return []\n",
        "tags": [],
        "commitMessage": "LeetSync: Two Sum (Easy) [manual]",
        "repositoryId": repository_id,
        "repositoryBranch": "main",
        "extensionVersion": "1.0.0",
        "clientVersion": "1.0.0",
    }

    # Main backend sync (should use commitMessage)
    sync_resp = await client.post(
        "/api/v1/sync",
        json=sync_body,
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert sync_resp.status_code == 200
    sync_data = sync_resp.json()
    assert sync_data["success"] is True
    assert sync_data["resultType"] in ("Success", "Updated", "Already Synced")
    assert sync_data["commitSha"] == "abc123"

    # Dashboard refresh endpoints
    me_resp = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access_token}"})
    assert me_resp.status_code == 200

    analytics_resp = await client.get("/api/v1/analytics", headers={"Authorization": f"Bearer {access_token}"})
    assert analytics_resp.status_code == 200
    analytics = analytics_resp.json()
    assert analytics.get("totalSolved", analytics.get("total_solved")) == 1
    assert analytics.get("easySolved", analytics.get("easy_solved")) == 1

    history_resp = await client.get(
        "/api/v1/sync/history",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert history_resp.status_code == 200
    assert "items" in history_resp.json()

    latest_commit_resp = await client.get(
        f"/api/v1/repositories/{repository_id}/latest-commit",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert latest_commit_resp.status_code in (200, 404)
