"""
Unit and integration tests for the Flask portfolio application.
Uses Python standard library unittest.
"""

import unittest
import json
import os
from app import app
from projects import PROJECTS, get_all_projects, get_drone_projects, get_project_by_id
from github_cache import get_github_stats, _read_cache, _write_cache


class PortfolioTestCase(unittest.TestCase):

    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()

    # ── Projects Module Tests ───────────────────────────────────────────────

    def test_projects_registry(self):
        projects = get_all_projects()
        self.assertGreater(len(projects), 0)
        for p in projects:
            self.assertIn("id", p)
            self.assertIn("title", p)
            self.assertIn("category", p)
            self.assertIn("status", p)

    def test_get_project_by_id(self):
        p = get_project_by_id("heavy-lift-hexacopter")
        self.assertIsNotNone(p)
        self.assertEqual(p["title"], "Heavy-Lift Hexacopter")
        self.assertIsNone(get_project_by_id("non-existent-id"))

    def test_get_drone_projects(self):
        drone_projects = get_drone_projects()
        self.assertGreater(len(drone_projects), 0)
        non_featured_seen = False
        for p in drone_projects:
            if p.get("featured"):
                self.assertFalse(non_featured_seen, "Featured project appeared after non-featured project")
            else:
                non_featured_seen = True

    # ── GitHub Cache Tests ──────────────────────────────────────────────────

    def test_cache_write_and_read(self):
        test_key = "unit_test_key"
        test_data = {"hello": "world"}

        _write_cache(test_key, test_data)
        data, freshness = _read_cache(test_key, ttl=3600)

        self.assertEqual(data, test_data)
        self.assertEqual(freshness, "fresh")

    def test_github_stats_fallback(self):
        stats = get_github_stats()
        self.assertIsInstance(stats, dict)
        self.assertIn("public_repos", stats)
        self.assertIn("followers", stats)
        self.assertIn("top_languages", stats)
        self.assertIn("total_stars", stats)

    # ── Flask Route Tests ───────────────────────────────────────────────────

    def test_home_page(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(b"Heavy-Lift" in response.data or b"Vaibhav" in response.data)

    def test_valid_project_detail_pages(self):
        for project in PROJECTS:
            response = self.client.get(f"/project/{project['id']}")
            self.assertEqual(response.status_code, 200)
            self.assertIn(project["title"].encode("utf-8"), response.data)

    def test_invalid_project_detail_page(self):
        response = self.client.get("/project/unknown-project-id")
        self.assertEqual(response.status_code, 404)
        self.assertIn(b"404", response.data)


if __name__ == "__main__":
    unittest.main()
