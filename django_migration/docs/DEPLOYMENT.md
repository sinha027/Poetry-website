# Production Deployment Guide

## Option A: Docker Compose (Recommended for Local Staging & VPS)
```bash
cd django_migration
cp .env.example .env
# Populate DJANGO_SECRET_KEY, DB_PASSWORD, DJANGO_ALLOWED_HOSTS, CORS/CSRF origins
docker compose up -d --build
docker compose exec web python manage.py makemigrations core authentication authors poetry engagement moderation analytics
docker compose exec web python manage.py migrate
docker compose exec web python manage.py collectstatic --noinput
```

## Option B: Managed PaaS (Cloud Run / Render / Railway / Fly.io)
1. Provision managed **PostgreSQL 16** and **Redis 7** (optional).
2. Set environment variables from `.env.example` with `DJANGO_SETTINGS_MODULE=config.settings.prod` and `DJANGO_DEBUG=false`.
3. Build the React frontend into `dist/` (only after swapping API calls in a cutover branch) or serve it separately on a CDN with `CORS_ALLOWED_ORIGINS` pointing to it.
4. Build & deploy the `django_migration/Dockerfile` container.
5. Run release command: `python manage.py migrate --noinput`.
6. Point health check probe to `GET /health/`.

## Pre-Launch Checklist
- [ ] `DJANGO_SECRET_KEY` is unique, random, >=50 chars.
- [ ] `DJANGO_DEBUG=false`, `SECURE_SSL_REDIRECT=true`, `SESSION_COOKIE_SECURE=true`, `CSRF_COOKIE_SECURE=true`.
- [ ] `GOOGLE_APPLICATION_CREDENTIALS` mounted securely (never baked into the Docker image).
- [ ] Automated daily `pg_dump` backups scheduled and restore-tested.
- [ ] `scripts/validate_migration.py` exited `0` on the final export manifest.
