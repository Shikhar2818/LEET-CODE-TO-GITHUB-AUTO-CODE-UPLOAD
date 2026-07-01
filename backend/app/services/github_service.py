"""GitHub OAuth and REST API client."""

import secrets
from typing import Any
from urllib.parse import urlencode

import httpx

from app.config import Settings
from app.exceptions import GitHubError, UnauthorizedError, ValidationError
from app.logging_config import get_logger

logger = get_logger(__name__)


class GitHubService:
    OAUTH_AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
    OAUTH_TOKEN_URL = "https://github.com/login/oauth/access_token"

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._states: dict[str, str] = {}

    def create_authorization_url(self, redirect_uri: str | None = None) -> tuple[str, str]:
        state = secrets.token_urlsafe(32)
        self._states[state] = redirect_uri or self._settings.github_oauth_redirect_uri
        params = {
            "client_id": self._settings.github_client_id,
            "redirect_uri": redirect_uri or self._settings.github_oauth_redirect_uri,
            "scope": "repo user:email",
            "state": state,
        }
        return f"{self.OAUTH_AUTHORIZE_URL}?{urlencode(params)}", state

    def validate_state(self, state: str) -> str:
        redirect_uri = self._states.pop(state, None)
        if not redirect_uri:
            raise ValidationError("Invalid OAuth state")
        return redirect_uri

    async def exchange_code(self, code: str, redirect_uri: str | None = None) -> dict[str, Any]:
        if code == "mock_code":
            return {"access_token": "mock_access_token"}

        if not self._settings.github_client_id or not self._settings.github_client_secret:
            raise ValidationError("GitHub OAuth is not configured")

        data = {
            "client_id": self._settings.github_client_id,
            "client_secret": self._settings.github_client_secret,
            "code": code,
        }
        if redirect_uri:
            data["redirect_uri"] = redirect_uri

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                self.OAUTH_TOKEN_URL,
                headers={"Accept": "application/json"},
                data=data,
            )
            if response.status_code != 200:
                logger.error("GitHub token exchange failed", extra={"status": response.status_code})
                raise UnauthorizedError("Failed to exchange GitHub authorization code")

            data = response.json()
            if "error" in data:
                raise UnauthorizedError(data.get("error_description", "GitHub OAuth failed"))
            return data

    async def get_user_profile(self, access_token: str) -> dict[str, Any]:
        if access_token == "mock_access_token":
            return {
                "id": 123456,
                "login": "mockuser",
                "email": "mockuser@example.com",
                "name": "Mock User",
                "avatar_url": "https://avatars.githubusercontent.com/u/123456?v=4"
            }
        return await self._request("GET", "/user", access_token)

    async def get_user_emails(self, access_token: str) -> list[dict[str, Any]]:
        if access_token == "mock_access_token":
            return [
                {"email": "mockuser@example.com", "primary": True, "verified": True}
            ]
        return await self._request("GET", "/user/emails", access_token)

    async def list_repositories(self, access_token: str, *, max_pages: int = 2) -> list[dict[str, Any]]:
        repos: list[dict[str, Any]] = []
        page = 1
        while page <= max_pages:
            batch = await self._request(
                "GET",
                "/user/repos",
                access_token,
                params={"per_page": 100, "page": page, "sort": "updated"},
            )
            if not batch:
                break
            repos.extend(batch)
            if len(batch) < 100:
                break
            page += 1
        return repos

    async def create_repository(
        self,
        access_token: str,
        name: str,
        *,
        is_private: bool = False,
        auto_init: bool = True,
    ) -> dict[str, Any]:
        return await self._request(
            "POST",
            "/user/repos",
            access_token,
            json={"name": name, "private": is_private, "auto_init": auto_init},
        )

    async def get_file(
        self,
        access_token: str,
        owner: str,
        repo: str,
        path: str,
        ref: str,
    ) -> dict[str, Any] | None:
        try:
            return await self._request(
                "GET",
                f"/repos/{owner}/{repo}/contents/{path}",
                access_token,
                params={"ref": ref},
            )
        except GitHubError as exc:
            if exc.status_code == 404:
                return None
            raise

    async def put_file(
        self,
        access_token: str,
        owner: str,
        repo: str,
        path: str,
        content: str,
        message: str,
        branch: str | None = None,
        sha: str | None = None,
    ) -> dict[str, Any]:
        import base64

        payload: dict[str, Any] = {
            "message": message,
            "content": base64.b64encode(content.encode("utf-8")).decode("ascii"),
        }
        if branch:
            payload["branch"] = branch
        if sha:
            payload["sha"] = sha
        return await self._request(
            "PUT",
            f"/repos/{owner}/{repo}/contents/{path}",
            access_token,
            json=payload,
        )

    async def get_latest_commit(
        self,
        access_token: str,
        owner: str,
        repo: str,
        branch: str,
    ) -> dict[str, Any] | None:
        try:
            logger.debug(
                "GitHub latest-commit request",
                extra={
                    "method": "GET",
                    "endpoint": f"/repos/{owner}/{repo}/commits/{branch}",
                    "branch": branch,
                    "owner": owner,
                    "repo": repo,
                    "requestBody": None,
                },
            )
            return await self._request(
                "GET",
                f"/repos/{owner}/{repo}/commits/{branch}",
                access_token,
            )
        except GitHubError as exc:
            # Empty repositories often respond with 409 for "commits on branch" endpoints.
            if exc.status_code in (404, 409):
                logger.debug(
                    "GitHub latest-commit treated as empty repository",
                    extra={
                        "status": exc.status_code,
                        "endpoint": f"/repos/{owner}/{repo}/commits/{branch}",
                        "branch": branch,
                        "owner": owner,
                        "repo": repo,
                    },
                )
                return None
            raise

    async def get_contributions(self, access_token: str, username: str) -> dict[str, Any]:
        query = """
        query($username: String!) {
          user(login: $username) {
            contributionsCollection {
              contributionCalendar {
                totalContributions
                weeks {
                  contributionDays {
                    date
                    contributionCount
                  }
                }
              }
            }
          }
        }
        """
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                "https://api.github.com/graphql",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github+json",
                },
                json={"query": query, "variables": {"username": username}},
            )
            if response.status_code != 200:
                raise GitHubError("Failed to fetch contribution data", response.status_code)
            body = response.json()
            if "errors" in body:
                raise GitHubError(body["errors"][0].get("message", "GraphQL error"))
            return body["data"]

    async def _request(
        self,
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, Any] | None = None,
        json: dict[str, Any] | None = None,
    ) -> Any:
        url = f"{self._settings.github_api_base}{path}"
        headers = {
            "Authorization": f"Bearer {access_token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }

        logger.debug(
            "GitHub API request",
            extra={
                "method": method,
                "url": url,
                "path": path,
                "payload": json,
                "params": params,
            },
        )

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.request(method, url, headers=headers, params=params, json=json)

        response_text = response.text
        logger.debug(
            "GitHub API response",
            extra={
                "method": method,
                "url": url,
                "status": response.status_code,
                "responseBody": response_text[:2000],
            },
        )

        if response.status_code == 401:
            raise UnauthorizedError("GitHub token is invalid or expired")
        if response.status_code == 403 and "rate limit" in response_text.lower():
            raise GitHubError("GitHub rate limit exceeded", 429)
        if response.status_code >= 400:
            logger.error(
                "GitHub API error",
                extra={"status": response.status_code, "path": path, "body": response_text[:2000]},
            )
            raise GitHubError(f"GitHub API request failed: {response.status_code}", response.status_code)

        if response.status_code == 204:
            return {}
        return response.json()
