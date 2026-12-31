#!/usr/bin/env bash
# One-time setup for macOS / Linux
set -e
cd "$(dirname "$0")"
echo "🌳 Setting up TreeSnap AI backend..."
cd backend
python3 -m venv .venv
./.venv/bin/python -m pip install --upgrade pip
./.venv/bin/python -m pip install -r requirements.txt
[ -f .env ] || cp .env.example .env
cd ../frontend
echo "🌿 Installing frontend packages..."
npm install
echo ""
echo "✅ Done. Put your free Groq key in backend/.env (GROQ_API_KEY=...)"
echo "   Then in VS Code: Terminal → Run Task → 'Run TreeSnap AI'"
