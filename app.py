"""
Flask portfolio app — Vaibhav Parashari.

Routes:
  GET /                    → Home page (hero, stats, drone projects, about, contact)
  GET /project/<id>        → Project detail (banner, README embed, commits)
"""

import os
from flask import Flask, render_template, abort

from github_cache import (
    get_github_stats,
    get_repo_details,
    get_repo_readme,
    get_repo_commits,
    get_user_events,
)
from projects import get_drone_projects, get_project_by_id, get_adjacent_projects

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "dev-key-change-in-production")


# ── Routes ─────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    """Home page: hero → GitHub stats strip → drone projects → about → contact."""
    stats = get_github_stats()
    events = get_user_events(count=8)
    projects = get_drone_projects()

    # Enrich each project with live repo data (stars, updated_at)
    for proj in projects:
        if proj.get("repo"):
            details = get_repo_details(proj["repo"])
            if details:
                proj["_stars"] = details.get("stargazers_count", 0)
                proj["_updated"] = details.get("updated_at", "")[:10]  # YYYY-MM-DD
                proj["_github_url"] = details.get("html_url", "")
                # Use API description if project doesn't have one
                if not proj.get("short_description") and details.get("description"):
                    proj["short_description"] = details["description"]

    return render_template(
        "index.html",
        stats=stats,
        events=events,
        projects=projects,
    )


@app.route("/project/<project_id>")
def project_detail(project_id):
    """Project detail page with README embed and recent commits."""
    proj = get_project_by_id(project_id)
    if proj is None:
        abort(404)

    readme_html = None
    commits = []
    repo_details = None

    if proj.get("repo"):
        readme_html = get_repo_readme(proj["repo"], proj.get("path"))
        commits_raw = get_repo_commits(proj["repo"], proj.get("path"), count=8)
        # Parse commit data into template-friendly format
        for c in (commits_raw or []):
            if isinstance(c, dict) and "commit" in c:
                commits.append({
                    "sha": c["sha"][:7],
                    "message": c["commit"]["message"].split("\n")[0],
                    "date": c["commit"]["author"]["date"][:10],
                    "url": c.get("html_url", "#"),
                })
        repo_details = get_repo_details(proj["repo"])

    prev_project, next_project = get_adjacent_projects(project_id)

    return render_template(
        "project.html",
        project=proj,
        readme_html=readme_html,
        commits=commits,
        repo_details=repo_details,
        prev_project=prev_project,
        next_project=next_project,
    )


@app.errorhandler(404)
def page_not_found(e):
    return render_template("base.html", error_title="404", error_message="Page not found."), 404


# ── Entry Point ────────────────────────────────────────────────────────────

if __name__ == "__main__":
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(debug=debug, host="0.0.0.0", port=5000)
