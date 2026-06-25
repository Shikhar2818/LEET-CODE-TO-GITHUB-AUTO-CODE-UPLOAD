"""Repository path and filename utilities."""

import re

from app.models import RepositoryLayout

LANGUAGE_EXTENSIONS: dict[str, str] = {
    "python": "py",
    "python3": "py",
    "c++": "cpp",
    "cpp": "cpp",
    "java": "java",
    "javascript": "js",
    "typescript": "ts",
    "go": "go",
    "rust": "rs",
    "c#": "cs",
    "csharp": "cs",
    "kotlin": "kt",
    "swift": "swift",
    "ruby": "rb",
    "scala": "scala",
    "php": "php",
    "c": "c",
}


def slugify_title(title: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9\s-]", "", title.lower())
    slug = re.sub(r"[\s_]+", "-", slug.strip())
    return slug


def get_solution_filename(language: str) -> str:
    normalized = language.lower().strip()
    ext = LANGUAGE_EXTENSIONS.get(normalized, "txt")
    if ext == "java":
        return "Solution.java"
    return f"solution.{ext}"


def build_repo_paths(
    layout: RepositoryLayout,
    problem_number: int,
    title: str,
    language: str,
    difficulty: str,
) -> tuple[str, str]:
    folder_name = f"{problem_number:04d}-{slugify_title(title)}"
    filename = get_solution_filename(language)

    if layout == RepositoryLayout.EASY_MEDIUM_HARD:
        base = f"{difficulty}/{folder_name}"
    else:
        base = folder_name

    solution_path = f"{base}/{filename}"
    readme_path = f"{base}/README.md"
    return solution_path, readme_path
