"""Synchronization orchestration service."""

import json
import time
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.exceptions import ForbiddenError, NotFoundError, SyncError, ValidationError
from app.models import Notification, NotificationType, Repository, SyncHistory, SyncStatus
from app.repositories.notification_repository import NotificationRepository
from app.repositories.repository_repository import RepositoryRepository
from app.repositories.retry_queue_repository import RetryQueueRepository
from app.repositories.sync_history_repository import SyncHistoryRepository
from app.schemas.sync import SyncHistoryResponse, SyncRequest, SyncResponse
from app.services.analytics_service import AnalyticsService
from app.services.auth_service import AuthService
from app.services.github_service import GitHubService
from app.services.readme_service import ReadmeService
from app.utils.hashing import hash_content
from app.utils.paths import build_repo_paths


class SyncService:
    RESULT_SUCCESS = "Success"
    RESULT_ALREADY_SYNCED = "Already Synced"
    RESULT_UPDATED = "Updated"
    RESULT_FAILED = "Failed"

    def __init__(
        self,
        session: AsyncSession,
        auth: AuthService,
        github: GitHubService,
        readme: ReadmeService,
        analytics: AnalyticsService,
    ) -> None:
        self._session = session
        self._auth = auth
        self._github = github
        self._readme = readme
        self._analytics = analytics
        self._repos = RepositoryRepository(session)
        self._history = SyncHistoryRepository(session)
        self._notifications = NotificationRepository(session)
        self._retry = RetryQueueRepository(session)

    async def sync_submission(self, user_id: str, request: SyncRequest) -> SyncResponse:
        start = time.perf_counter()
        repository = await self._repos.get_by_id(request.repository_id)
        if not repository or repository.user_id != user_id:
            raise ForbiddenError("Repository not found or access denied")

        record = SyncHistory(
            user_id=user_id,
            repository_id=repository.id,
            problem_number=request.problem_number,
            problem_title=request.title,
            difficulty=request.difficulty,
            language=request.language,
            runtime=request.runtime,
            memory=request.memory,
            tags=json.dumps(request.tags),
            status=SyncStatus.PROCESSING,
        )
        await self._history.create(record)

        try:
            result = await self._execute_sync(user_id, repository, request, record)
            record.status = SyncStatus.COMPLETED
            record.completed_at = datetime.now(timezone.utc)
            record.result_type = result.result_type
            record.commit_sha = result.commit_sha
            await self._history.update(record)

            if result.success and result.result_type in (self.RESULT_SUCCESS, self.RESULT_UPDATED):
                await self._analytics.record_sync(user_id, request)
                await self._notifications.create(
                    Notification(
                        user_id=user_id,
                        title="Sync Successful",
                        message=f"Synced {request.title} to GitHub",
                        type=NotificationType.SUCCESS,
                    )
                )
            elif result.result_type == self.RESULT_ALREADY_SYNCED:
                await self._notifications.create(
                    Notification(
                        user_id=user_id,
                        title="Already Synced",
                        message=f"{request.title} is already up to date",
                        type=NotificationType.INFORMATION,
                    )
                )

            result.execution_time = round(time.perf_counter() - start, 3)
            return result
        except Exception as exc:
            record.status = SyncStatus.FAILED
            record.completed_at = datetime.now(timezone.utc)
            record.error_message = str(exc)
            record.result_type = self.RESULT_FAILED
            await self._history.update(record)
            await self._notifications.create(
                Notification(
                    user_id=user_id,
                    title="Sync Failed",
                    message=str(exc),
                    type=NotificationType.ERROR,
                )
            )
            raise SyncError(str(exc)) from exc

    async def _execute_sync(
        self,
        user_id: str,
        repository: Repository,
        request: SyncRequest,
        record: SyncHistory,
    ) -> SyncResponse:
        access_token = await self._auth.get_github_access_token(user_id)
        branch = request.repository_branch or repository.default_branch

        solution_path, readme_path = build_repo_paths(
            repository.repository_layout,
            request.problem_number,
            request.title,
            request.language,
            request.difficulty.value,
        )

        existing = await self._github.get_file(
            access_token,
            repository.repository_owner,
            repository.repository_name,
            solution_path,
            branch,
        )

        new_hash = hash_content(request.source_code)
        if existing:
            import base64

            existing_content = base64.b64decode(existing["content"]).decode("utf-8")
            if hash_content(existing_content) == new_hash:
                return SyncResponse(
                    success=True,
                    resultType=self.RESULT_ALREADY_SYNCED,
                    commitSha=existing.get("sha"),
                    commitUrl=None,
                    executionTime=0,
                    errorMessage=None,
                )
            result_type = self.RESULT_UPDATED
            solution_sha = existing["sha"]
        else:
            result_type = self.RESULT_SUCCESS
            solution_sha = None

        commit_message = f"LeetSync: {request.title} ({request.difficulty.value})"
        record.commit_message = commit_message

        solution_result = await self._github.put_file(
            access_token,
            repository.repository_owner,
            repository.repository_name,
            solution_path,
            request.source_code,
            commit_message,
            branch,
            sha=solution_sha,
        )

        readme = self._readme.generate(request)
        readme_existing = await self._github.get_file(
            access_token,
            repository.repository_owner,
            repository.repository_name,
            readme_path,
            branch,
        )
        await self._github.put_file(
            access_token,
            repository.repository_owner,
            repository.repository_name,
            readme_path,
            readme,
            commit_message,
            branch,
            sha=readme_existing["sha"] if readme_existing else None,
        )

        commit_sha = solution_result.get("commit", {}).get("sha")
        commit_url = f"https://github.com/{repository.repository_owner}/{repository.repository_name}/commit/{commit_sha}"

        return SyncResponse(
            success=True,
            resultType=result_type,
            commitSha=commit_sha,
            commitUrl=commit_url,
            executionTime=0,
            errorMessage=None,
        )

    async def get_history(
        self,
        user_id: str,
        *,
        limit: int = 20,
        offset: int = 0,
        status: SyncStatus | None = None,
    ) -> tuple[list[SyncHistoryResponse], int]:
        items, total = await self._history.list_for_user(
            user_id, limit=limit, offset=offset, status=status
        )
        return [SyncHistoryResponse.model_validate(item) for item in items], total

    async def retry_sync(self, user_id: str, sync_id: str) -> SyncResponse:
        record = await self._history.get_by_id(sync_id)
        if not record or record.user_id != user_id:
            raise NotFoundError("Sync record not found")
        if record.status != SyncStatus.FAILED:
            raise ValidationError("Only failed syncs can be retried")

        raise ValidationError(
            "Retry requires original submission payload; use extension resubmit for now"
        )
