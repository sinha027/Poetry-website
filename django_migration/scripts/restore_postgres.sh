#!/usr/bin/env bash
# Safe PostgreSQL restore script verifying SHA-256 before restoring into a TARGET DB.
set -euo pipefail

DUMP_FILE="${1:?Usage: ./scripts/restore_postgres.sh <backup.dump> [target_db]}"
TARGET_DB="${2:-silent_verse_restore_verify}"
DB_USER="${DB_USER:-silent_verse_user}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-5432}"

if [ -f "${DUMP_FILE}.sha256" ]; then
  echo "Verifying checksum..."
  sha256sum -c "${DUMP_FILE}.sha256"
fi

echo "Restoring ${DUMP_FILE} into target database '${TARGET_DB}'..."
pg_restore --no-owner --no-privileges --exit-on-error \
  -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$TARGET_DB" \
  "$DUMP_FILE"

echo "Restore completed into '${TARGET_DB}'."
