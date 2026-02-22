#!/bin/bash
set -e

# ──────────────────────────────────────────────────────────────
# Verify local database health
# ──────────────────────────────────────────────────────────────

DB_NAME="ride_matching"
PASS=0
FAIL=0

check() {
    local label="$1"
    shift
    if "$@" &>/dev/null; then
        echo "  ✅ $label"
        PASS=$((PASS + 1))
    else
        echo "  ❌ $label"
        FAIL=$((FAIL + 1))
    fi
}

echo "🔍 Verifying local database..."
echo ""

# 1. PostgreSQL running?
check "PostgreSQL is running" pg_isready -q

# 2. Can connect?
check "Can connect to '${DB_NAME}'" psql -d "$DB_NAME" -c "SELECT 1"

# 3. PostGIS enabled?
check "PostGIS extension loaded" psql -d "$DB_NAME" -tAc "SELECT PostGIS_Version();"

# 4. Tables exist? (Prisma schema pushed)
TABLE_COUNT=$(psql -d "$DB_NAME" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';" 2>/dev/null || echo "0")
if [ "$TABLE_COUNT" -gt 0 ] 2>/dev/null; then
    echo "  ✅ Schema applied (${TABLE_COUNT} tables)"
    PASS=$((PASS + 1))
else
    echo "  ❌ No tables found — run 'npm run db:push'"
    FAIL=$((FAIL + 1))
fi

# 5. GiST index on Driver.location?
IDX=$(psql -d "$DB_NAME" -tAc "SELECT indexname FROM pg_indexes WHERE tablename='Driver' AND indexdef LIKE '%gist%';" 2>/dev/null)
if [ -n "$IDX" ]; then
    echo "  ✅ GiST index on Driver.location ($IDX)"
    PASS=$((PASS + 1))
else
    echo "  ⚠️  No GiST index found on Driver table"
    FAIL=$((FAIL + 1))
fi

# 6. DATABASE_URL check
cd "$(dirname "$0")/.."
if [ -f .env ]; then
    URL=$(grep -v '^#' .env | grep DATABASE_URL | head -1 | cut -d= -f2- | tr -d '"')
    HOST=$(echo "$URL" | sed -E 's|.*@([^:/]+).*|\1|')
    MASKED=$(echo "$URL" | sed -E 's|://([^:]+):([^@]*)@|://\1:****@|')
    echo ""
    echo "  📌 DATABASE_URL: $MASKED"
    if [ "$HOST" = "localhost" ] || [ "$HOST" = "127.0.0.1" ]; then
        echo "  ✅ Pointing to LOCAL database"
        PASS=$((PASS + 1))
    else
        echo "  ⚠️  Pointing to REMOTE: $HOST"
        FAIL=$((FAIL + 1))
    fi
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Result: ${PASS} passed, ${FAIL} failed"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

[ "$FAIL" -eq 0 ] && exit 0 || exit 1
