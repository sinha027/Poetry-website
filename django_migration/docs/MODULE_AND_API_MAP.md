# Module, Frontend Preservation & API Map

## Strategy to Preserve 100% of Existing UI/UX

The existing React 19 + Vite 8 + Tailwind CSS v4 + `motion` 12 frontend stays intact. Django serves the compiled SPA bundle (`../dist/index.html`) for all non-API paths via `SpaEntryView`, preserving:
- All **11 pages** (`HomePage`, `VerticalReaderPage`, `PoemDetailPage`, `ExplorePage`, `CollectionsPage`, `AuthorsPage`, `StaticPages`, `AuthPage`, `ReaderDashboardPage`, `AdminDashboardPage`, `AuthorStudioPage`) and **all `RouteView` client-side routes**.
- All **9 components** including `WelcomeSplash` (with Web Audio synthesis in `src/lib/welcomeAudio.ts`), `PostcardModal` (HTML5 canvas PNG export), `EditorialMedia`, `PoemCard`, `ReportModal`, `Navbar`, `Footer`, `ErrorBoundary`, and `AuthorAnalyticsDashboard`.
- All rounded luxury styling, editorial typography, and animations.

When cutting over the frontend in a separate branch, replace the function bodies of `src/services/firestoreService.ts` with `fetch()` calls targeting the exact Django endpoints below (passing `Authorization: Bearer <firebase-id-token>` when authenticated).

## Endpoint Map

| Method | Path | Replaces (`firestoreService.ts`) | Auth / Permission |
|---|---|---|---|
| `GET` | `/health/` | — | Public |
| `GET` | `/api/schema/`, `/api/docs/` | — | Public (OpenAPI / Swagger) |
| `GET` | `/api/v1/public-library/` | `fetchPublicLibrary()` | Public (cached 60s) |
| `GET/PUT/PATCH` | `/api/v1/site-settings/book/` | `saveBookSettingsInDb()` | Public GET, Admin write |
| `GET/PATCH` | `/api/v1/me/` | `ensureUserProfile()`, `updateReaderProfile()` | Active Authenticated |
| `GET` | `/api/v1/me/is-admin/` | `checkIsAdminRecord()` | Authenticated |
| `GET` | `/api/v1/me/activity/?includeAuthorStudio=true` | `fetchUserActivity()` | Active Authenticated |
| `GET` | `/api/v1/admin/dashboard/` | `fetchAdminDashboardData()` | Admin only |
| `GET` | `/api/v1/admin/users/` | Admin Users tab | Admin only |
| `PATCH` | `/api/v1/admin/users/{uid}/suspension/` | `adminToggleUserSuspension()` | Admin only |
| `CRUD` | `/api/v1/admins/` | `admins` collection | Admin only |
| `GET/PATCH` | `/api/v1/authors/` | `authorProfiles` list/detail/edit | Public approved GET, Owner edit |
| `POST` | `/api/v1/authors/apply/` | `submitAuthorApplicationInDb()` | Active Authenticated (atomic profile + private app) |
| `PATCH` | `/api/v1/authors/{uid}/review/` | `adminReviewAuthorApplication()` | Admin only (atomic approval + role + notification) |
| `PATCH` | `/api/v1/authors/{uid}/featured/` | `adminToggleFeaturedAuthor()` | Admin only |
| `POST` | `/api/v1/authors/{uid}/follow/` | `toggleFollowInDb()` | Active Authenticated (atomic counter + notification) |
| `GET` | `/api/v1/author-applications/` | `authorApplications` | Owner (own row) / Admin (all rows) |
| `CRUD` | `/api/v1/categories/` | `adminCreateCategory()` | Public GET, Admin write |
| `CRUD` | `/api/v1/poems/` | `savePoemInDb()`, `deletePoemInDb()` | Public published GET, Admin CRUD |
| `POST` | `/api/v1/poems/{poemId}/share/` | `incrementShareCountInDb()` | Public (atomic `+1`) |
| `PATCH` | `/api/v1/poems/{poemId}/flags/` | `adminUpdatePoemFlags()` | Admin only |
| `POST` | `/api/v1/poems/{poemId}/bookmark/` | `toggleBookmarkInDb()` | Active Authenticated (atomic counter) |
| `POST` | `/api/v1/poems/{poemId}/like/` | `toggleLikeInDb()` | Active Authenticated (atomic counter + notification) |
| `POST` | `/api/v1/poems/{poemId}/read/` | `recordReadingHistoryInDb()` | Active Authenticated (upsert + `viewCount +1`) |
| `GET/POST` | `/api/v1/poems/{poemId}/comments/` | `fetchCommentsForPoem()`, `addCommentInDb()` | Public GET visible, Auth POST (respects `commentsEnabled`) |
| `DELETE` | `/api/v1/comments/{commentId}/` | Delete comment | Owner or Admin |
| `PATCH` | `/api/v1/comments/{commentId}/status/` | Hide/show comment | Admin only |
| `CRUD` | `/api/v1/collections/` | `saveCollectionInDb()` | Public published GET, Admin CRUD (syncs order) |
| `GET` | `/api/v1/notifications/` | Reader notifications | Recipient only |
| `PATCH` | `/api/v1/notifications/{id}/read/` | `markNotificationReadInDb()` | Recipient only |
| `POST` | `/api/v1/reports/` | `submitReportInDb()` | Active Authenticated |
| `GET/PATCH` | `/api/v1/reports/{id}/status/` | `adminResolveReport()` | Admin only |
| `POST/GET` | `/api/v1/newsletter-subscribers/` | `subscribeNewsletterInDb()` | Public throttled POST, Admin GET/DELETE |
| `POST/GET` | `/api/v1/contact-messages/` | `submitContactMessageInDb()` | Public throttled POST, Admin GET/DELETE |
| `POST` | `/api/v1/analytics/visit/` | `recordAnalyticsSiteVisit()` | Public throttled |
| `POST` | `/api/v1/analytics/poem-view/` | `recordAnalyticsPoemView()` | Public throttled |
| `POST` | `/api/v1/analytics/read-time/` | `flushAnalyticsReadTime()` | Public throttled (clamped `1..300s`) |
| `POST` | `/api/v1/analytics/share/` | `recordAnalyticsShare()` | Public throttled |
| `GET` | `/api/v1/admin/analytics/` | `fetchAuthorAnalyticsData()` | Admin only |
| `GET` | `/api/v1/admin/analytics/export-csv/` | CSV export button | Admin only |
