#!/bin/bash

# Database Setup Script for Bambu
# Uses Docker Compose when available, otherwise local PostgreSQL.

set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "🗄️  Bambu Database Setup"
echo "============================="

DB_NAME="${DATABASE_NAME:-bambu}"
DB_USER="${DATABASE_USERNAME:-postgres}"
DB_HOST="${DATABASE_HOST:-localhost}"
DB_PORT="${DATABASE_PORT:-5432}"

if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
  DB_NAME="${DATABASE_NAME:-$DB_NAME}"
  DB_USER="${DATABASE_USERNAME:-$DB_USER}"
  DB_HOST="${DATABASE_HOST:-$DB_HOST}"
  DB_PORT="${DATABASE_PORT:-$DB_PORT}"
fi

use_docker=false

if command -v docker &> /dev/null && [ -f "docker-compose.yml" ] && docker compose version &> /dev/null; then
  if docker compose ps --status running postgres 2>/dev/null | grep -q postgres; then
    use_docker=true
    echo "✅ PostgreSQL Docker container is running"
  else
    echo "🐳 Starting PostgreSQL via Docker Compose..."
    if ./scripts/docker-db.sh up; then
      use_docker=true
    else
      echo "⚠️  Docker setup failed, trying local PostgreSQL..."
    fi
  fi
fi

if [ "$use_docker" = true ]; then
  DOCKER_DB_USER=postgres
  DOCKER_DB_NAME=bambu

  if docker compose exec -T postgres psql -U "$DOCKER_DB_USER" -d "$DOCKER_DB_NAME" -c "SELECT version();" >/dev/null 2>&1; then
    echo "✅ Database connection successful (Docker)"
    DB_NAME="$DOCKER_DB_NAME"
    DB_USER="$DOCKER_DB_USER"
    DB_HOST=localhost
    DB_PORT=5433
  else
    echo "❌ Failed to connect to database via Docker"
    exit 1
  fi
else
  if ! command -v psql &> /dev/null; then
    echo "❌ PostgreSQL is not available."
    echo "   Option A — Docker (recommended):"
    echo "     npm run db:up"
    echo "   Option B — Install PostgreSQL locally:"
    echo "     macOS: brew install postgresql && brew services start postgresql"
    echo "     Ubuntu: sudo apt-get install postgresql postgresql-contrib"
    exit 1
  fi

  if ! pg_isready -h "$DB_HOST" -p "$DB_PORT" >/dev/null 2>&1; then
    echo "❌ PostgreSQL is not running on $DB_HOST:$DB_PORT."
    echo "   Start Docker: npm run db:up"
    echo "   Or start local PostgreSQL:"
    echo "   - macOS: brew services start postgresql"
    echo "   - Ubuntu: sudo systemctl start postgresql"
    exit 1
  fi

  echo "✅ PostgreSQL is running (local)"

  if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -lqt 2>/dev/null | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    echo "✅ Database '$DB_NAME' already exists"
  else
    echo "📝 Creating database '$DB_NAME'..."
    createdb -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" "$DB_NAME"
    echo "✅ Database '$DB_NAME' created successfully"
  fi

  if psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT version();" >/dev/null 2>&1; then
    echo "✅ Database connection successful (local)"
  else
    echo "❌ Failed to connect to database"
    exit 1
  fi
fi

if [ ! -f ".env" ]; then
  echo "⚠️  .env file not found. Copy .env.example to .env and configure it."
elif [ "$use_docker" = true ]; then
  echo "ℹ️  For Docker local DB, ensure .env uses localhost:5432 (not Supabase DATABASE_URL)."
fi

echo ""
echo "🎉 Database setup complete!"
echo ""
echo "📋 Database Information:"
echo "   - Name: $DB_NAME"
echo "   - Host: $DB_HOST"
echo "   - Port: $DB_PORT"
echo "   - User: $DB_USER"
echo ""
echo "🚀 Next steps:"
echo "   npm run migration:run"
echo "   npm run start:dev"
