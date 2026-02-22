#!/bin/bash
# Prints the effective DATABASE_URL that Prisma would use, with password masked.
set -e

cd "$(dirname "$0")/.."

# Source .env the same way Prisma does
if [ -f .env ]; then
  export $(grep -v '^#' .env | grep DATABASE_URL | xargs)
fi

if [ -z "$DATABASE_URL" ]; then
  echo "❌ DATABASE_URL is NOT set in .env"
  exit 1
fi

# Mask password
MASKED=$(echo "$DATABASE_URL" | sed -E 's|://([^:]+):([^@]*)@|://\1:****@|')
echo "📌 Effective DATABASE_URL: $MASKED"

# Extract host
HOST=$(echo "$DATABASE_URL" | sed -E 's|.*@([^:/]+).*|\1|')
echo "🏠 Host: $HOST"

if [ "$HOST" = "localhost" ] || [ "$HOST" = "127.0.0.1" ]; then
  echo "✅ Pointing to LOCAL database"
else
  echo "⚠️  WARNING: Pointing to REMOTE database ($HOST)"
fi
