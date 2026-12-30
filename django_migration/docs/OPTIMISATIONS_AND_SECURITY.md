# Optimisations & Security Controls

## Performance & Query Optimisations
1. **Single-Roundtrip Public Library (`GET /api/v1/public-library/`)**: Mirrors `fetchPublicLibrary()` in one response, cached for 60s (Redis in prod, LocMem in dev) and invalidated automatically on poem/collection/category/author/like/comment/settings mutations.
2. **N+1 Prevention**: Uses `select_related("author")` on `PoemViewSet` / `CollectionViewSet` and `prefetch_related("collection_items")` on collections.
3. **Database-Level Aggregations**: Uses SQL `Count()` annotations for `likeCounts` and `commentCounts` instead of loading 500–1000 documents into browser memory (removing Firestore's `limit(500)` truncation ceiling).
4. **Atomic Counter Updates**: Uses `F()` expressions + `Greatest(..., 0)` inside `transaction.atomic()` and `select_for_update()` for bookmarks, likes, follows, views, shares, and analytics rollups — eliminating race conditions.
5. **Composite Indexes**: Added on `(status, -published_at)`, `(status, category)`, `(author_id, status)`, `(is_featured, is_daily_verse)`, `(role, account_status)`, `(approval_status, is_featured)`, `(poem_id, status)`, and `(recipient_id, is_read)`.
6. **Ordered Collection Join Table**: `CollectionPoem` enables fast relational queries alongside the preserved `poemIds` JSON snapshot.
7. **Static Asset Delivery**: Whitenoise serves compressed, hashed Vite assets cleanly without an extra nginx layer for smaller deployments.

## Security Hardening
- **RBAC Parity with `firestore.rules`**: Centralized in `apps/core/permissions.py` (`IsPlatformAdmin`, `IsPlatformAdminOrReadOnly`, `IsOwnerOrAdmin`, `IsActiveAuthenticated`).
- **Strict PII Isolation**: `users`, `authorApplications`, `newsletterSubscribers`, `contactMessages`, `reports`, and `analytics*` reject unauthenticated and non-admin readers at the viewset permission and queryset layers.
- **CSRF / XSS / SQLi Protection**: Django `CsrfViewMiddleware`, DRF serializer validation, parameterized ORM queries (zero raw SQL string interpolation), `X_FRAME_OPTIONS = "DENY"`, `SECURE_CONTENT_TYPE_NOSNIFF = True`, `REFERRER_POLICY = "strict-origin-when-cross-origin"`.
- **Rate Throttling**: Dedicated DRF throttles on `analytics` (`60/minute`) and `public_forms` (`15/hour`) to protect newsletter, contact, and analytics ingestion endpoints from spam/abuse.
- **Secret Management**: All secrets (`DJANGO_SECRET_KEY`, `DB_PASSWORD`, `GOOGLE_APPLICATION_CREDENTIALS`) load exclusively from environment variables via `.env`; `config/settings/prod.py` refuses to boot with placeholder keys.
- **Suspended Account Rejection**: `FirebaseIDTokenAuthentication` and `IsActiveAuthenticated` block suspended accounts immediately.
