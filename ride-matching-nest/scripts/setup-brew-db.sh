#!/bin/bash
set -e

# ──────────────────────────────────────────────────────────────
# Homebrew PostgreSQL + PostGIS Local Setup
# Uses postgresql@17 because Homebrew PostGIS 3.6+ is built
# for PG17/18 only (PG14/16 lack the postgis.control file).
# ──────────────────────────────────────────────────────────────

PG_VERSION="17"
PG_FORMULA="postgresql@${PG_VERSION}"
DB_NAME="ride_matching"
DB_USER=$(whoami)

echo "🚀 Setting up local PostgreSQL ${PG_VERSION} + PostGIS..."

# 1. Check Homebrew
if ! command -v brew &>/dev/null; then
    echo "❌ Homebrew not found. Install from https://brew.sh"
    exit 1
fi

# 2. Install
echo "📦 Installing ${PG_FORMULA} and postgis..."
brew install "$PG_FORMULA" postgis 2>/dev/null || true

# 3. Stop any conflicting PG versions
for v in 14 15 16; do
    brew services stop "postgresql@${v}" 2>/dev/null || true
done

# 4. Start PG17
echo "🔌 Starting ${PG_FORMULA}..."
brew services start "$PG_FORMULA"
sleep 3

# 5. Verify connection
if ! psql postgres -c "SELECT 1" &>/dev/null; then
    echo "❌ Cannot connect to PostgreSQL. Check 'brew services list'."
    exit 1
fi

# 6. Create database
if psql postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
    echo "⚠️  Database '${DB_NAME}' already exists — skipping."
else
    echo "✨ Creating database '${DB_NAME}'..."
    createdb "$DB_NAME"
fi

# 7. Enable PostGIS
echo "🌍 Enabling PostGIS extension..."
psql -d "$DB_NAME" -c "CREATE EXTENSION IF NOT EXISTS postgis;"
psql -d "$DB_NAME" -c "CREATE EXTENSION IF NOT EXISTS postgis_topology;" 2>/dev/null || true

# 8. Summary
echo ""
echo "┌─────────────────────────────────────────────────┐"
echo "│ ✅  Setup complete!                             │"
echo "│                                                 │"
echo "│  PG version : $(psql -d "$DB_NAME" -tAc "SHOW server_version;")"
echo "│  PostGIS    : $(psql -d "$DB_NAME" -tAc "SELECT PostGIS_Version();")"
echo "│  Database   : ${DB_NAME}                        │"
echo "│  User       : ${DB_USER}                        │"
echo "│                                                 │"
echo "│  DATABASE_URL:                                  │"
echo "│  postgresql://${DB_USER}:@localhost:5432/${DB_NAME}  │"
echo "└─────────────────────────────────────────────────┘"
