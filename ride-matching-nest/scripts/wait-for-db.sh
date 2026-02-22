#!/bin/bash
set -e

echo "⏳ Waiting for ride-matching-db to overlap healthy..."

# Loop until pg_isready returns 0
until docker exec ride-matching-db pg_isready -U postgres > /dev/null 2>&1; do
  echo -n "."
  sleep 1
done

echo ""
echo "✅ Database is ready!"
