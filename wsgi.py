"""
WSGI entry point for PythonAnywhere deployment.

PythonAnywhere Web App config screen:
  Source code:   /home/<username>/portfolio
  Working dir:   /home/<username>/portfolio
  WSGI file:     /home/<username>/portfolio/wsgi.py
  Python version: 3.10 (or whichever matches your virtualenv)

This file is the only thing PythonAnywhere's Apache/uWSGI calls.
"""

import sys
import os

# ── Path setup ──────────────────────────────────────────────────────────────
# Ensure the project root is on sys.path so `from app import app` works.
project_home = os.path.dirname(os.path.abspath(__file__))
if project_home not in sys.path:
    sys.path.insert(0, project_home)

# ── Import the Flask application object ─────────────────────────────────────
from app import app as application  # noqa: F401
# PythonAnywhere's WSGI server looks for a callable named `application`.

# ── Production safety check ─────────────────────────────────────────────────
# Ensure debug is never True in production. The app.py already reads
# FLASK_DEBUG from the environment, so this is a belt-and-suspenders guard.
application.debug = os.environ.get("FLASK_DEBUG", "0") == "1"
