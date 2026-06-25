"""Tests for README generation."""

from datetime import datetime, timezone

from app.models import Difficulty
from app.schemas.sync import SyncRequest
from app.services.readme_service import ReadmeService


def test_readme_contains_required_sections():
    service = ReadmeService()
    submission = SyncRequest(
        problemNumber=1,
        title="Two Sum",
        difficulty=Difficulty.EASY,
        language="Python",
        runtime="45 ms",
        memory="14 MB",
        submissionTime=datetime.now(timezone.utc),
        url="https://leetcode.com/problems/two-sum/",
        sourceCode="class Solution: pass",
        tags=["Array", "Hash Table"],
        repositoryId="test-repo-id",
        repositoryBranch="main",
    )
    readme = service.generate(submission)
    assert "Two Sum" in readme
    assert "Easy" in readme
    assert "Python" in readme
    assert "45 ms" in readme
    assert "Complexity" in readme
    assert "leetcode.com/problems/two-sum" in readme
