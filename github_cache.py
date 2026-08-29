"""
GitHub REST API client with file-based TTL caching.
No auth required (public data only) — respects the 60 req/hour
unauthenticated rate limit. PythonAnywhere-compatible: no threads,
no background processes, pure request-response with disk cache.
"""

import base64
import json
import os
import time
from pathlib import Path

import requests

GITHUB_USER = "Bishu-crypto"
API_ROOT = "https://api.github.com"
CACHE_DIR = Path(__file__).parent / "cache"
DEFAULT_TTL = 3600  # 1 hour, in seconds

CACHE_DIR.mkdir(exist_ok=True)


def _cache_path(key: str) -> Path:
    safe_key = key.replace("/", "__")
    return CACHE_DIR / f"{safe_key}.json"


def _read_cache(key: str, ttl: int = DEFAULT_TTL):
    path = _cache_path(key)
    if not path.exists():
        return None, None
    try:
        with open(path, "r") as f:
            entry = json.load(f)
    except (json.JSONDecodeError, OSError):
        return None, None

    age = time.time() - entry.get("cached_at", 0)
    data = entry.get("data")
    if age < ttl:
        return data, "fresh"
    return data, "stale"  # expired but usable as a fallback


def _write_cache(key: str, data):
    path = _cache_path(key)
    try:
        with open(path, "w") as f:
            json.dump({"cached_at": time.time(), "data": data}, f)
    except OSError:
        pass  # cache write failure shouldn't break the request


def _get(url: str, cache_key: str, ttl: int = DEFAULT_TTL):
    """Fetch with cache-first, graceful degradation to stale cache on failure."""
    cached, freshness = _read_cache(cache_key, ttl)
    if freshness == "fresh":
        return cached

    try:
        resp = requests.get(url, timeout=8, headers={"Accept": "application/vnd.github+json"})
        if resp.status_code == 200:
            data = resp.json()
            _write_cache(cache_key, data)
            return data
        # Non-200 (e.g. rate-limited, 404) — fall back to stale cache if we have it
        if cached is not None:
            return cached
        return None
    except requests.RequestException:
        # Network failure — serve stale cache if available, else give up gracefully
        if cached is not None:
            return cached
        return None


def get_user_profile():
    """User stats: public_repos, followers, etc."""
    return _get(f"{API_ROOT}/users/{GITHUB_USER}", f"user_profile_{GITHUB_USER}")


def get_repos():
    """All public non-fork repos, sorted by most recently updated."""
    data = _get(
        f"{API_ROOT}/users/{GITHUB_USER}/repos?sort=updated&per_page=100",
        f"repos_{GITHUB_USER}",
    )
    if not data:
        return []
    return [r for r in data if not r.get("fork")]


def get_repo_details(repo_name: str):
    """Single repo info: description, stars, language, updated_at."""
    return _get(
        f"{API_ROOT}/repos/{GITHUB_USER}/{repo_name}",
        f"repo_details_{repo_name}",
    )


def get_repo_readme(repo_name: str, path: str | None = None):
    """
    Fetch and render a README to HTML.

    If `path` is given, scopes to README.md inside that subfolder
    (e.g. path="projects/aerial_manipulator_path_following") using the
    GitHub Contents API — so each sub-project shows its own README
    instead of the repo root's. Falls back to repo-root README if
    `path` is None or the subfolder has no README.
    """
    import markdown as md

    if path:
        url = f"{API_ROOT}/repos/{GITHUB_USER}/{repo_name}/contents/{path}/README.md"
        cache_key = f"readme_{repo_name}_{path}"
    else:
        url = f"{API_ROOT}/repos/{GITHUB_USER}/{repo_name}/readme"
        cache_key = f"readme_{repo_name}_root"

    data = _get(url, cache_key)
    if not data or "content" not in data:
        return None

    try:
        raw = base64.b64decode(data["content"]).decode("utf-8")
    except (ValueError, UnicodeDecodeError):
        return None

    return md.markdown(raw, extensions=["fenced_code", "tables"])


def get_repo_commits(repo_name: str, path: str | None = None, count: int = 5):
    """Recent commits list, optionally scoped to a subfolder path."""
    url = f"{API_ROOT}/repos/{GITHUB_USER}/{repo_name}/commits?per_page={count}"
    if path:
        url += f"&path={path}"
    cache_key = f"commits_{repo_name}_{path or 'root'}"
    return _get(url, cache_key) or []


def get_repo_languages(repo_name: str):
    """Language breakdown dict for the repo."""
    return _get(
        f"{API_ROOT}/repos/{GITHUB_USER}/{repo_name}/languages",
        f"languages_{repo_name}",
    ) or {}


def get_user_events(count: int = 10):
    """Recent push events for the GitHub stats strip / activity feed."""
    data = _get(
        f"{API_ROOT}/users/{GITHUB_USER}/events/public?per_page={count}",
        f"events_{GITHUB_USER}",
    )
    return data or []


def get_github_stats() -> dict:
    """
    Aggregate stats for the hero/stats strip.
    Returns a dict that's always safe to pass to templates
    (never None — missing fields default gracefully).
    """
    profile = get_user_profile() or {}
    repos = get_repos() or []

    # Top languages across all repos
    lang_counts: dict[str, int] = {}
    for r in repos:
        lang = r.get("language")
        if lang:
            lang_counts[lang] = lang_counts.get(lang, 0) + 1
    top_langs = sorted(lang_counts, key=lang_counts.get, reverse=True)[:5]

    # Total stars
    total_stars = sum(r.get("stargazers_count", 0) for r in repos)

    return {
        "public_repos": profile.get("public_repos", len(repos)),
        "followers": profile.get("followers", 0),
        "top_languages": top_langs,
        "total_stars": total_stars,
        "avatar_url": profile.get("avatar_url", ""),
    }
