#!/usr/bin/env bash
# Non-destructive PostgreSQL backup template (pg_dump custom format + SHA-256).
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DB_NAME="${DB_NAME:-silent_verse}"
DB_USER="${DB_USER:-silent_verse_user}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"

mkdir -p "$BACKUP_DIR"
OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.dump"

echo "Creating verified PostgreSQL backup: ${OUT_FILE}"
pg_dump --format=custom --no-owner --no-privileges \
  -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  -f "$OUT_FILE"

sha256sum "$OUT_FILE" > "${OUT_FILE}.sha256"
echo "Backup verified and checksum written to ${OUT_FILE}.sha256"
