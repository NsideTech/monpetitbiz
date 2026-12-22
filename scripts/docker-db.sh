#!/bin/bash

# PostgreSQL via Docker Compose for local development

set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if ! command -v docker &> /dev/null; then
  echo "❌ Docker is not installed."
  echo "   Install Docker Desktop: https://www.docker.com/products/docker-desktop/"
  exit 1
fi

if ! docker compose version &> /dev/null; then
  echo "❌ Docker Compose is not available."
  exit 1
fi

load_env() {
  # Local Docker credentials are fixed in docker-compose.yml — do not read app .env
  # (which may point at Supabase) for container operations.
  :
}

LOCAL_DB_USER=postgres
LOCAL_DB_PASSWORD=password
LOCAL_DB_NAME=bambu
LOCAL_DB_PORT=5433

wait_for_postgres() {
  local attempts=0
  local max_attempts=30

  echo "⏳ Waiting for PostgreSQL to be ready..."
  until docker compose exec -T postgres pg_isready -U "$LOCAL_DB_USER" -d "$LOCAL_DB_NAME" >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge "$max_attempts" ]; then
      echo "❌ PostgreSQL did not become ready in time."
      docker compose logs --tail=20 postgres
      exit 1
    fi
    sleep 1
  done
  echo "✅ PostgreSQL is ready"
}

case "${1:-up}" in
  up)
    load_env
    echo "🐳 Starting PostgreSQL (Docker)..."
    docker compose up -d postgres
    wait_for_postgres
    echo ""
    echo "📋 Connection (set these in .env for the Nest app):"
    echo "   DATABASE_HOST=localhost"
    echo "   DATABASE_PORT=$LOCAL_DB_PORT"
    echo "   DATABASE_USERNAME=$LOCAL_DB_USER"
    echo "   DATABASE_PASSWORD=$LOCAL_DB_PASSWORD"
    echo "   DATABASE_NAME=$LOCAL_DB_NAME"
    echo ""
    echo "Next: npm run migration:run && npm run start:dev"
    ;;
  down)
    echo "🐳 Stopping PostgreSQL (Docker)..."
    docker compose down
    echo "✅ Stopped (data kept in volume bambu_pgdata)"
    ;;
  reset)
    load_env
    echo "🐳 Resetting PostgreSQL (Docker) — all data will be deleted..."
    docker compose down -v
    docker compose up -d postgres
    wait_for_postgres
    echo "✅ Fresh database ready. Run: npm run migration:run"
    ;;
  logs)
    docker compose logs -f postgres
    ;;
  psql)
    docker compose exec postgres psql -U "$LOCAL_DB_USER" -d "$LOCAL_DB_NAME"
    ;;
  *)
    echo "Usage: $0 {up|down|reset|logs|psql}"
    exit 1
    ;;
esac
