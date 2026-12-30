# Backup, Migration, Validation & Rollback Runbook

## Golden Rules
1. **Never write to or delete documents from live Cloud Firestore** during migration.
2. **Never run destructive Django migrations** against production data.
3. Always keep the existing React + Vite + Firestore app running until staging validation passes 100%.

## Step 1: Backup Before Anything Else
1. **PostgreSQL pre-migration backup** (if target DB already exists):
   ```bash
   ./scripts/backup_postgres.sh ./backups
   ```
2. **Firestore read-only export** (creates JSON snapshots of all 20 collections + `manifest.json` with SHA-256 hashes & counter sums):
   ```bash
   export GOOGLE_APPLICATION_CREDENTIALS=/secure/path/to/readonly-service-account.json
   python scripts/export_firestore_to_json.py --output-dir ./exports/$(date -u +%Y%m%d)
   ```
   Store an encrypted copy of `./exports/<date>` off-machine as your immutable source archive.

## Step 2: Dry-Run Import (Zero Commits)
```bash
python scripts/import_json_to_django.py \
  --input-dir ./exports/<date> \
  --dry-run
```
Verify:
- SHA-256 checksum verification passes for all JSON files.
- Zero constraint, length, or type parsing errors.
- Transaction rolls back cleanly.

## Step 3: Execute Staging Import & Validate
```bash
python scripts/import_json_to_django.py --input-dir ./exports/<date>
python scripts/validate_migration.py --input-dir ./exports/<date>
```
`validate_migration.py` exits `0` ONLY if **all 20 collection counts** AND **all counter sums** (`viewCount`, `likeCount`, `bookmarkCount`, `shareCount`, `followerCount`, `visitCount`, `totalReadSeconds`, `readSeconds`, `siteVisits`, `poemViews`, `uniqueSessions`, `returningVisits`) match `manifest.json` exactly.

Re-running `import_json_to_django.py` is **100% idempotent** (`update_or_create` keyed on exact original document IDs).

## Step 4: Regression Verification Checklist
- [ ] Run `python manage.py test tests` — all pass.
- [ ] Confirm `viveksinha8961@gmail.com` retains full admin privileges (via verified Firebase token or `AdminRecord`).
- [ ] Compare `/api/v1/public-library/` output against original `fetchPublicLibrary()`.
- [ ] Confirm multiline stanza line breaks match verbatim on migrated poems.
- [ ] Confirm `authorApplications`, `newsletterSubscribers`, `contactMessages`, and `analytics*` return `401/403` for anonymous/non-admin callers.
- [ ] Confirm `POST /api/v1/poems/{id}/like/` updates `likeCount` atomically and emits a notification.
- [ ] Confirm `POST /api/v1/analytics/read-time/` clamps deltas to `1..300`.
- [ ] Confirm CSV export downloads cleanly from `/api/v1/admin/analytics/export-csv/`.

## Step 5: Rollback Plan
1. Because live Firestore is **never mutated**, rolling back the frontend/traffic to the original Firebase-backed deployment restores 100% service immediately.
2. To revert PostgreSQL to its pre-migration state, restore the verified dump into a clean database using:
   ```bash
   ./scripts/restore_postgres.sh ./backups/<dump_file>.dump silent_verse_restore_verify
   ```
   Verify record counts before swapping `DB_NAME`.
