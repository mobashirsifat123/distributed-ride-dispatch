#!/usr/bin/env bash
# ────────────────────────────────────────────────────────────────────
# Test Database Setup (Homebrew Edition)
#
# Creates a dedicated `ride_test` database on the local PG17 instance,
# enables PostGIS, and applies the Prisma schema.
#
# Usage:  bash test/setup-test-db.sh
# ────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

DB_NAME="ride_test"
DB_USER=$(whoami)

echo "▸ Setting up test database ($DB_NAME)..."

# 1. Ensure PostgreSQL is running
if ! pg_isready -q 2>/dev/null; then
    echo "  Starting PostgreSQL 17..."
    brew services start postgresql@17
    sleep 3
fi

# 2. Create database (idempotent)
if psql postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
    echo "  ⚠️  Database '$DB_NAME' already exists — dropping for clean state."
    dropdb "$DB_NAME"
fi
echo "  Creating database '$DB_NAME'..."
createdb "$DB_NAME"

# 3. Enable PostGIS
echo "  Enabling PostGIS..."
psql -d "$DB_NAME" -c "CREATE EXTENSION IF NOT EXISTS postgis;" 2>&1

# 4. Apply schema via Prisma
echo "  Pushing Prisma schema..."
cd "$PROJECT_ROOT"
DATABASE_URL="postgresql://${DB_USER}:@localhost:5432/${DB_NAME}?schema=public" \
    npx prisma db push --force-reset --accept-data-loss 2>&1

echo "✔ Test database '$DB_NAME' is ready on localhost:5432"
echo "  DATABASE_URL=postgresql://${DB_USER}:@localhost:5432/${DB_NAME}?schema=public"
