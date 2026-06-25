"""Tests for repository path utilities."""

from app.models import RepositoryLayout
from app.utils.paths import build_repo_paths, get_solution_filename


def test_problem_folders_layout():
    solution, readme = build_repo_paths(
        RepositoryLayout.PROBLEM_FOLDERS, 1, "Two Sum", "Python", "Easy"
    )
    assert solution == "0001-two-sum/solution.py"
    assert readme == "0001-two-sum/README.md"


def test_easy_medium_hard_layout():
    solution, readme = build_repo_paths(
        RepositoryLayout.EASY_MEDIUM_HARD, 42, "Trapping Rain Water", "C++", "Hard"
    )
    assert solution == "Hard/0042-trapping-rain-water/solution.cpp"
    assert readme == "Hard/0042-trapping-rain-water/README.md"


def test_java_filename():
    assert get_solution_filename("Java") == "Solution.java"
