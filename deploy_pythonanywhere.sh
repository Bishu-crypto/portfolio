#!/usr/bin/env bash
# ==============================================================================
# PythonAnywhere Automated Setup Script for Flask Portfolio
# Run this script inside a PythonAnywhere Bash Console:
#   bash deploy_pythonanywhere.sh
# ==============================================================================

set -e

USERNAME=$(whoami)
PROJECT_DIR="/home/${USERNAME}/portfolio"
VENV_DIR="/home/${USERNAME}/.virtualenvs/portfolio-env"

echo "=== 🚀 Starting PythonAnywhere Setup for ${USERNAME} ==="

# 1. Clone repository if not present, or pull latest changes
if [ -d "${PROJECT_DIR}" ]; then
    echo "📁 Portfolio directory exists. Pulling latest code..."
    cd "${PROJECT_DIR}"
    git pull origin main || echo "⚠️ Git pull failed or local repo not connected to remote."
else
    echo "📥 Cloning portfolio repository..."
    git clone https://github.com/Bishu-crypto/portfolio.git "${PROJECT_DIR}"
    cd "${PROJECT_DIR}"
fi

# 2. Set up virtual environment
echo "🐍 Creating virtual environment with Python 3.10..."
if [ ! -d "${VENV_DIR}" ]; then
    python3.10 -m venv "${VENV_DIR}"
fi

source "${VENV_DIR}/bin/activate"

# 3. Install dependencies
echo "📦 Installing required packages..."
pip install --upgrade pip
pip install -r "${PROJECT_DIR}/requirements.txt"

# 4. Verify WSGI file configuration
echo "⚙️ Checking WSGI entry point..."
if [ -f "${PROJECT_DIR}/wsgi.py" ]; then
    echo "✅ wsgi.py found at ${PROJECT_DIR}/wsgi.py"
else
    echo "❌ Error: wsgi.py missing!"
    exit 1
fi

echo "=========================================================================="
echo "🎉 Setup Script Completed Successfully!"
echo ""
echo "Next Steps in PythonAnywhere Web Tab Dashboard (https://www.pythonanywhere.com/user/${USERNAME}/webapps/):"
echo ""
echo "1. Code Section:"
echo "   - Source code:       ${PROJECT_DIR}"
echo "   - Working directory: ${PROJECT_DIR}"
echo "   - WSGI configuration file: Edit the WSGI file link and replace its content with:"
echo "     ------------------------------------------------------------------"
echo "     import sys, os"
echo "     project_home = '${PROJECT_DIR}'"
echo "     if project_home not in sys.path:"
echo "         sys.path.insert(0, project_home)"
echo "     from app import app as application"
echo "     ------------------------------------------------------------------"
echo ""
echo "2. Virtualenv Section:"
echo "   - Enter Path: ${VENV_DIR}"
echo ""
echo "3. Static Files Section:"
echo "   - URL:  /static/"
echo "   - Path: ${PROJECT_DIR}/static"
echo ""
echo "4. Reload Button:"
echo "   - Click green 'Reload ${USERNAME}.pythonanywhere.com' button!"
echo "=========================================================================="
