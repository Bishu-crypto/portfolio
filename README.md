# Portfolio Website — Vaibhav Parashari

A high-performance, dark-themed Flask portfolio web application showcasing UAV engineering, flight dynamics, SITL simulation, and embedded flight systems projects.

## Key Features

- **Live GitHub API Integration with Disk Caching**: Serves live GitHub profile stats, project READMEs, and commit history while caching responses locally (`cache/*.json`) to handle GitHub rate-limiting and offline fallback gracefully.
- **Dynamic Project Registry**: Modular `projects.py` configuration linking project cards directly to subfolder READMEs inside external GitHub repositories.
- **Production-Ready Architecture**: WSGI wrapper (`wsgi.py`) pre-configured for instant deployment on PythonAnywhere.
- **Lightweight & Fast**: Built with pure Flask, custom CSS (glassmorphism UI, technical UAV background overlays, zero heavy JS frameworks).

---

## Workspace Structure

```
.
├── app.py                # Main Flask application and route handlers
├── projects.py           # Single source of truth for portfolio projects
├── github_cache.py       # REST API client with file-based TTL caching
├── wsgi.py               # WSGI entry point for PythonAnywhere hosting
├── test_app.py           # Unit and integration test suite
├── requirements.txt      # Python dependencies (Flask, requests, markdown)
├── cache/                # Auto-generated JSON file cache for GitHub API data
├── static/
│   ├── css/style.css     # Premium dark/light themes & glassmorphism layout
│   ├── js/main.js        # Dynamic theme toggling & interactive UI controls
│   └── images/           # Tech background overlays & project card/banner assets
└── templates/
    ├── base.html         # Common layout base, navbar, footer, error modals
    ├── index.html        # Home page (Hero, Stats, UAV Projects, About, Contact)
    └── project.html      # Project detail view (README renderer, Commit history)
```

---

## Local Development

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Run the Development Server
```bash
FLASK_DEBUG=1 python3 app.py
```
Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your browser.

---

## Testing

Run the automated test suite to verify routes, caching behavior, and project data models:

```bash
python3 test_app.py
```

---

## Deployment on PythonAnywhere

1. **Upload/Clone Codebase**: Place the project directory under `/home/<your-username>/portfolio`.
2. **Virtual Environment**:
   ```bash
   mkvirtualenv --python=python3.10 portfolio-env
   pip install -r requirements.txt
   ```
3. **Web App Configuration**:
   - **Source code**: `/home/<your-username>/portfolio`
   - **Working directory**: `/home/<your-username>/portfolio`
   - **WSGI configuration file**: `/home/<your-username>/portfolio/wsgi.py`
4. **Static Files**:
   - `URL`: `/static/`
   - `Path`: `/home/<your-username>/portfolio/static`
5. **Reload**: Click the **Reload** button on the PythonAnywhere Web tab.
