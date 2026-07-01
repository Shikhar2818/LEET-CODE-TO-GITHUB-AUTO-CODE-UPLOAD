"""Repository management service."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.exceptions import ForbiddenError, NotFoundError, ValidationError
from app.models import Repository
from app.repositories.repository_repository import RepositoryRepository
from app.schemas.repository import (
    CreateRepositoryRequest,
    GitHubRepositoryItem,
    RepositoryListResponse,
    RepositoryResponse,
    UpdateRepositoryRequest,
)
from app.services.auth_service import AuthService
from app.services.github_service import GitHubService


class RepositoryService:
    def __init__(
        self,
        session: AsyncSession,
        auth: AuthService,
        github: GitHubService,
    ) -> None:
        self._session = session
        self._auth = auth
        self._github = github
        self._repos = RepositoryRepository(session)

    async def list_github_repositories(self, user_id: str) -> RepositoryListResponse:
        access_token = await self._auth.get_github_access_token(user_id)
        raw = await self._github.list_repositories(access_token)
        repositories = [
            GitHubRepositoryItem(
                owner=repo["owner"]["login"],
                name=repo["name"],
                defaultBranch=repo.get("default_branch", "main"),
                isPrivate=repo.get("private", False),
            )
            for repo in raw
        ]
        return RepositoryListResponse(repositories=repositories)

    async def create_or_link(self, user_id: str, request: CreateRepositoryRequest) -> RepositoryResponse:
        access_token = await self._auth.get_github_access_token(user_id)

        if request.create_new:
            if not request.name.strip():
                raise ValidationError("Repository name cannot be empty")
            profile = await self._github.get_user_profile(access_token)
            owner = profile["login"]
            await self._github.create_repository(
                access_token,
                request.name,
                is_private=request.is_private,
            )
        else:
            owner = request.owner
            if not request.name.strip():
                raise ValidationError("Repository name cannot be empty")

        existing = await self._repos.get_by_user_owner_name(user_id, owner, request.name)
        if existing:
            await self._repos.deactivate_all_for_user(user_id)
            existing.is_active = True
            existing.default_branch = request.default_branch
            existing.repository_layout = request.repository_layout
            existing.is_private = request.is_private
            updated = await self._repos.update(existing)
            return self._to_response(updated)

        repository = Repository(
            user_id=user_id,
            repository_owner=owner,
            repository_name=request.name,
            default_branch=request.default_branch,
            repository_layout=request.repository_layout,
            is_private=request.is_private,
            is_active=True,
        )
        created = await self._repos.create(repository)
        return self._to_response(created)

    async def get_active(self, user_id: str) -> RepositoryResponse | None:
        repo = await self._repos.get_active_for_user(user_id)
        return self._to_response(repo) if repo else None

    async def update(self, user_id: str, repository_id: str, request: UpdateRepositoryRequest) -> RepositoryResponse:
        repo = await self._repos.get_by_id(repository_id)
        if not repo or repo.user_id != user_id:
            raise NotFoundError("Repository not found")

        if request.default_branch is not None:
            repo.default_branch = request.default_branch
        if request.repository_layout is not None:
            repo.repository_layout = request.repository_layout
        if request.is_active is not None:
            repo.is_active = request.is_active

        updated = await self._repos.update(repo)
        return self._to_response(updated)

    async def get_latest_commit(self, user_id: str, repository_id: str) -> dict | None:
        repo = await self._repos.get_by_id(repository_id)
        if not repo or repo.user_id != user_id:
            raise ForbiddenError("Repository not found")
        access_token = await self._auth.get_github_access_token(user_id)
        commit = await self._github.get_latest_commit(
            access_token,
            repo.repository_owner,
            repo.repository_name,
            repo.default_branch,
        )
        if not commit:
            return None
        return {
            "sha": commit["sha"],
            "message": commit["commit"]["message"],
            "date": commit["commit"]["author"]["date"],
            "url": commit["html_url"],
        }

    @staticmethod
    def _to_response(repo: Repository) -> RepositoryResponse:
        return RepositoryResponse(
            id=repo.id,
            owner=repo.repository_owner,
            name=repo.repository_name,
            defaultBranch=repo.default_branch,
            repositoryLayout=repo.repository_layout,
            isPrivate=repo.is_private,
            isActive=repo.is_active,
        )
