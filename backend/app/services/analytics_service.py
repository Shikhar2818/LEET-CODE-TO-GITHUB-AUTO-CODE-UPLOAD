"""Analytics computation and persistence."""

import json
import re
from collections import Counter
from datetime import date, datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Analytics, Difficulty
from app.repositories.analytics_repository import AnalyticsRepository
from app.repositories.sync_history_repository import SyncHistoryRepository
from app.schemas.analytics import AnalyticsResponse, ContributionDay, ContributionsResponse
from app.schemas.sync import SyncRequest
from app.services.auth_service import AuthService
from app.services.github_service import GitHubService


class AnalyticsService:
    def __init__(
        self,
        session: AsyncSession,
        auth: AuthService,
        github: GitHubService,
    ) -> None:
        self._session = session
        self._auth = auth
        self._github = github
        self._analytics = AnalyticsRepository(session)
        self._history = SyncHistoryRepository(session)

    async def get_analytics(self, user_id: str) -> AnalyticsResponse:
        analytics = await self._analytics.get_for_user(user_id)
        if not analytics:
            analytics = Analytics(user_id=user_id)
            await self._analytics.create(analytics)

        languages = json.loads(analytics.languages_json or "{}")
        monthly = json.loads(analytics.monthly_progress_json or "{}")

        return AnalyticsResponse(
            totalSolved=analytics.total_solved,
            easySolved=analytics.easy_count,
            mediumSolved=analytics.medium_count,
            hardSolved=analytics.hard_count,
            currentStreak=analytics.current_streak,
            longestStreak=analytics.longest_streak,
            weeklyStreak=analytics.weekly_streak,
            averageRuntime=analytics.average_runtime,
            averageMemory=analytics.average_memory,
            languagesUsed=languages,
            monthlyProgress=monthly,
            lastUpdated=analytics.last_updated,
        )

    async def record_sync(self, user_id: str, submission: SyncRequest) -> None:
        analytics = await self._analytics.get_for_user(user_id)
        if not analytics:
            analytics = Analytics(user_id=user_id)
            await self._analytics.create(analytics)

        existing = await self._history.find_completed(
            user_id,
            submission.repository_id,
            submission.problem_number,
            submission.language,
        )
        if existing and existing.result_type in ("Success", "Updated", "Already Synced"):
            if existing.result_type != "Updated":
                return

        analytics.total_solved += 1
        if submission.difficulty == Difficulty.EASY:
            analytics.easy_count += 1
        elif submission.difficulty == Difficulty.MEDIUM:
            analytics.medium_count += 1
        else:
            analytics.hard_count += 1

        languages: dict[str, int] = json.loads(analytics.languages_json or "{}")
        languages[submission.language] = languages.get(submission.language, 0) + 1
        analytics.languages_json = json.dumps(languages)
        analytics.favorite_language = max(languages, key=languages.get)

        monthly: dict[str, int] = json.loads(analytics.monthly_progress_json or "{}")
        month_key = submission.submission_time.strftime("%Y-%m")
        monthly[month_key] = monthly.get(month_key, 0) + 1
        analytics.monthly_progress_json = json.dumps(monthly)

        runtime = self._parse_runtime(submission.runtime)
        memory = self._parse_memory(submission.memory)
        if runtime is not None:
            count = analytics.total_solved
            analytics.average_runtime = (
                (analytics.average_runtime * (count - 1) + runtime) / count
            )
        if memory is not None:
            count = analytics.total_solved
            analytics.average_memory = (
                (analytics.average_memory * (count - 1) + memory) / count
            )

        await self._update_streaks(analytics, submission.submission_time.date())
        analytics.last_updated = datetime.now(timezone.utc)
        await self._analytics.update(analytics)

    async def _update_streaks(self, analytics: Analytics, sync_date: date) -> None:
        today = datetime.now(timezone.utc).date()
        if sync_date == today:
            analytics.current_streak += 1
        elif sync_date == today - timedelta(days=1):
            analytics.current_streak += 1
        else:
            analytics.current_streak = 1

        analytics.longest_streak = max(analytics.longest_streak, analytics.current_streak)

        week_start = today - timedelta(days=today.weekday())
        if sync_date >= week_start:
            analytics.weekly_streak += 1

    async def get_contributions(self, user_id: str, username: str) -> ContributionsResponse:
        access_token = await self._auth.get_github_access_token(user_id)
        data = await self._github.get_contributions(access_token, username)
        calendar = data["user"]["contributionsCollection"]["contributionCalendar"]
        days: list[ContributionDay] = []
        for week in calendar["weeks"]:
            for day in week["contributionDays"]:
                days.append(ContributionDay(date=day["date"], count=day["contributionCount"]))
        return ContributionsResponse(total=calendar["totalContributions"], days=days)

    @staticmethod
    def _parse_runtime(value: str | None) -> float | None:
        if not value:
            return None
        match = re.search(r"([\d.]+)", value)
        return float(match.group(1)) if match else None

    @staticmethod
    def _parse_memory(value: str | None) -> float | None:
        if not value:
            return None
        match = re.search(r"([\d.]+)", value)
        return float(match.group(1)) if match else None
