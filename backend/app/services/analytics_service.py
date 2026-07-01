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

        await self._refresh_from_history(user_id, analytics)
        return self._to_response(analytics)

    async def record_sync(self, user_id: str, submission: SyncRequest) -> None:
        analytics = await self._analytics.get_for_user(user_id)
        if not analytics:
            analytics = Analytics(user_id=user_id)
            await self._analytics.create(analytics)

        await self._refresh_from_history(user_id, analytics)

    async def _refresh_from_history(self, user_id: str, analytics: Analytics) -> None:
        records = await self._history.list_successful_for_analytics(user_id)

        seen_keys: set[tuple[str, int, str]] = set()
        easy = medium = hard = 0
        languages: Counter[str] = Counter()
        monthly: Counter[str] = Counter()
        runtimes: list[float] = []
        memories: list[float] = []
        sync_dates: list[date] = []

        for record in records:
            key = (record.repository_id, record.problem_number, record.language)
            if key in seen_keys:
                continue
            seen_keys.add(key)

            if record.difficulty == Difficulty.EASY:
                easy += 1
            elif record.difficulty == Difficulty.MEDIUM:
                medium += 1
            else:
                hard += 1

            languages[record.language] += 1

            sync_at = record.completed_at or record.created_at
            if sync_at:
                sync_dates.append(sync_at.date())
                monthly[sync_at.strftime("%Y-%m")] += 1

            runtime = self._parse_runtime(record.runtime)
            memory = self._parse_memory(record.memory)
            if runtime is not None:
                runtimes.append(runtime)
            if memory is not None:
                memories.append(memory)

        total = len(seen_keys)
        current_streak, longest_streak, weekly_streak = self._compute_streaks(sync_dates)

        analytics.total_solved = total
        analytics.easy_count = easy
        analytics.medium_count = medium
        analytics.hard_count = hard
        analytics.current_streak = current_streak
        analytics.longest_streak = longest_streak
        analytics.weekly_streak = weekly_streak
        analytics.languages_json = json.dumps(dict(languages))
        analytics.monthly_progress_json = json.dumps(dict(monthly))
        analytics.favorite_language = languages.most_common(1)[0][0] if languages else None
        analytics.average_runtime = sum(runtimes) / len(runtimes) if runtimes else 0.0
        analytics.average_memory = sum(memories) / len(memories) if memories else 0.0
        analytics.last_updated = datetime.now(timezone.utc)
        await self._analytics.update(analytics)

    @staticmethod
    def _compute_streaks(sync_dates: list[date]) -> tuple[int, int, int]:
        if not sync_dates:
            return 0, 0, 0

        unique_dates = sorted(set(sync_dates))
        today = datetime.now(timezone.utc).date()

        longest = 0
        streak = 0
        previous: date | None = None
        for sync_date in unique_dates:
            if previous and sync_date == previous + timedelta(days=1):
                streak += 1
            else:
                streak = 1
            longest = max(longest, streak)
            previous = sync_date

        current = 0
        if unique_dates[-1] in (today, today - timedelta(days=1)):
            cursor = unique_dates[-1]
            for sync_date in reversed(unique_dates):
                if sync_date == cursor:
                    current += 1
                    cursor -= timedelta(days=1)
                else:
                    break

        week_start = today - timedelta(days=today.weekday())
        weekly = sum(1 for sync_date in set(sync_dates) if sync_date >= week_start)

        return current, longest, weekly

    @staticmethod
    def _to_response(analytics: Analytics) -> AnalyticsResponse:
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
