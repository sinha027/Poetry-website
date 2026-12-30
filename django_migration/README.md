# The Silent Verse — Complete Standalone Python Django Website

This directory contains a **complete standalone full-website migration** of **The Silent Verse — Magical Love** from **React 19 + TypeScript + Vite + Firebase** into:

- **Backend**: Python 3.12+, Django 5.x, Django REST Framework, Django ORM, pure Django Session Authentication (+ optional Google OAuth via `django-allauth`)
- **Frontend**: HTML5 Django Templates, Tailwind CSS v4, Vanilla JavaScript, Lucide Icons, HTML5 Canvas Postcard Exporter, Web Audio API Welcome Splash
- **Database**: PostgreSQL (preserving all 20 Firestore collections, exact string IDs, and timestamps)
- **Deployment**: Gunicorn, WhiteNoise, Docker & Docker Compose, environment-based configuration

The standalone application inside `django_migration/` requires **zero React, TypeScript, Vite, or Firebase packages at runtime**.

> **Honesty & Safety Notice**
> - Your original **React + Vite + Tailwind + Firebase** app in the repository root is **100% untouched** and still builds cleanly.
> - Your live Cloud Firestore database (`ai-studio-9222bd67-eb3b-484e-9bbe-71c1a9d23bd7` in project `forward-expanse-56t0w`) has **not** been modified or exported yet.
> - **No dummy or fabricated production data** is included anywhere.
> - **Runtime Django/PostgreSQL/pytest execution has NOT been run inside AI Studio**, because this container is Node.js-only without `django`, `pip`, `psql`, `pg_dump`, or `sqlite3`. Python syntax (`py_compile`), JavaScript syntax (`node --check`), and Django template tag balance were verified.

## Folder Structure

```text
django_migration/
├── manage.py
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── README.md
├── requirements/
│   ├── base.txt             # Zero Firebase runtime packages
│   ├── dev.txt
│   ├── prod.txt
│   └── migration.txt        # Isolated firebase-admin strictly for one-time export
├── config/
│   ├── asgi.py / wsgi.py / urls.py
│   └── settings/{base,dev,prod}.py
├── apps/
│   ├── core/                # web_views.py (all HTML5 pages), context_processors.py, templatetags/, SiteSettings
│   ├── authentication/      # Custom User (string uid PK), AdminRecord, session auth + DRF /api/v1/
│   ├── authors/             # AuthorProfile, AuthorApplicationPrivate (strict PII isolation)
│   ├── poetry/              # Category, Poem, Collection, CollectionPoem
│   ├── engagement/          # Bookmark, Like, Follow, ReadingHistory, Comment, Notification + atomic services
│   ├── moderation/          # Report, NewsletterSubscriber, ContactMessage
│   └── analytics/           # AnalyticsVisitor, AnalyticsPoemView, AnalyticsDaily + 1..300s clamp + CSV export
├── templates/
│   ├── base/                # base.html (Tailwind v4 + fonts + Lucide + modals), error.html (403/404/500)
│   ├── components/          # navbar, footer, poem_card, welcome_splash, postcard_modal, report_modal
│   ├── pages/               # home, vertical_reader, explore, categories, daily_verse, collections, collection_detail, poem_detail, authors, author_profile, about, contact, legal
│   ├── accounts/            # auth.html (Sign In / Register + optional Google OAuth)
│   └── dashboards/          # reader_dashboard, author_studio, author_analytics, admin_dashboard
├── static/
│   ├── css/app.css          # Exact visual tokens, dark mode, animations, paper grain, luxury rounded cards
│   ├── js/                  # app.js, postcard.js (Canvas), welcome_audio.js (Web Audio API), analytics.js
│   └── images/              # All 6 copied real book/author JPG assets
├── media/
├── scripts/
│   ├── export_firestore_to_json.py   # Read-only export of all 20 collections + SHA-256 manifest
│   ├── import_json_to_django.py      # Idempotent ORM importer with --dry-run rollback
│   ├── validate_migration.py         # Count, sum, and orphan relationship verification
│   ├── backup_postgres.sh            # pg_dump custom format + SHA-256 checksum
│   └── restore_postgres.sh           # Checksum-verified pg_restore template
├── tests/
│   ├── test_web_views.py
│   ├── test_models_and_constraints.py
│   ├── test_permissions_and_rbac.py
│   ├── test_api_parity.py
│   └── test_migration_scripts.py
└── docs/
    ├── FRONTEND_MIGRATION_REPORT.md  # Complete 23-module React -> Django HTML5 map
    ├── SCHEMA_COMPATIBILITY.md       # All 20 collections + blueprint vs firestore.rules differences
    ├── MODULE_AND_API_MAP.md         # API contract parity notes
    ├── BACKUP_MIGRATION_ROLLBACK.md  # Zero-loss migration & rollback playbook
    ├── OPTIMISATIONS_AND_SECURITY.md # Indexes, caching, atomic F(), security hardening
    └── DEPLOYMENT.md                 # Local VS Code, Docker Compose, production setup
```

## Quick Start (Local Machine / VS Code)

```bash
cd django_migration
cp .env.example .env
# Edit .env with strong DJANGO_SECRET_KEY and PostgreSQL credentials
# Optional: set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_SECRET for Google Sign-In

python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements/dev.txt

# 1. Generate and apply migrations
python manage.py makemigrations core authentication authors poetry engagement moderation analytics
python manage.py migrate

# 2. Run automated tests (offline SQLite option for local CI)
USE_SQLITE_FOR_TESTS=true pytest

# 3. Launch the complete HTML5 Django website
python manage.py runserver
# Visit http://localhost:8000/ (OpenAPI docs at http://localhost:8000/api/docs/)
```

### One-Time Read-Only Firestore Data Migration

Install the isolated migration dependency only when exporting from live Firestore:

```bash
pip install -r requirements/migration.txt
python scripts/export_firestore_to_json.py --output-dir ./exports
python scripts/import_json_to_django.py --input-dir ./exports --dry-run
python scripts/import_json_to_django.py --input-dir ./exports
python scripts/validate_migration.py --input-dir ./exports
```

### Optional Production Tailwind CSS v4 Build

By default, `templates/base/base.html` loads `@tailwindcss/browser@4` for instant zero-build parity. For a fully self-hosted production bundle without a CDN, compile `static/css/app.css` with `@tailwindcss/cli` into `static/css/dist.css` and swap the stylesheet tag in `templates/base/base.html`.

## Pending Local Steps
1. Install Python dependencies and PostgreSQL locally or via `docker compose up --build`.
2. Run `makemigrations`, `migrate`, and `pytest`.
3. Provide a read-only GCP service account JSON to export and import your live Firestore records.
4. Create/reset passwords for migrated email accounts (Firebase Auth passwords cannot be exported) or enable Google OAuth via `GOOGLE_OAUTH_CLIENT_ID`/`GOOGLE_OAUTH_SECRET`.
5. Run end-to-end QA in a browser before cutting over traffic.
