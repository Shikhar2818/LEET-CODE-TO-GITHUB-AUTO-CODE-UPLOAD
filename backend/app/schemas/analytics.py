"""Analytics schemas."""

from datetime import datetime

from pydantic import BaseModel, Field


class AnalyticsResponse(BaseModel):
    total_solved: int = Field(alias="totalSolved")
    easy_solved: int = Field(alias="easySolved")
    medium_solved: int = Field(alias="mediumSolved")
    hard_solved: int = Field(alias="hardSolved")
    current_streak: int = Field(alias="currentStreak")
    longest_streak: int = Field(alias="longestStreak")
    weekly_streak: int = Field(alias="weeklyStreak")
    average_runtime: float = Field(alias="averageRuntime")
    average_memory: float = Field(alias="averageMemory")
    languages_used: dict[str, int] = Field(alias="languagesUsed")
    monthly_progress: dict[str, int] = Field(alias="monthlyProgress")
    last_updated: datetime | None = Field(default=None, alias="lastUpdated")

    model_config = {"populate_by_name": True}


class ContributionDay(BaseModel):
    date: str
    count: int


class ContributionsResponse(BaseModel):
    total: int
    days: list[ContributionDay]
