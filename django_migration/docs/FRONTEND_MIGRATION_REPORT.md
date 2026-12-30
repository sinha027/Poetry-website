# Frontend Migration Report: React + Firebase -> Django 5 + HTML5 + Tailwind CSS v4 + Vanilla JS

This standalone application inside `django_migration/` removes all runtime dependencies on React 19, TypeScript, Vite, and Firebase. Every original page, modal, visual token, animation, and interactive workflow has been rebuilt as server-rendered Django HTML5 templates paired with Vanilla JS and Tailwind CSS v4.

## Page & Component Mapping (23/23 Modules)

| Original React Module | Django Template / View / JS Asset | Notes |
| --- | --- | --- |
| `HomePage.tsx` | `templates/pages/home.html` + `web_views.home_view` | Cover hero, gilded ornament, About card, Contents chapter list, embedded book scroll |
| `VerticalReaderPage.tsx` | `templates/pages/vertical_reader.html` + `web_views.vertical_reader_view` | Full-screen snap-scroll reel, collection reading mode, chrome hidden |
| `ExplorePage.tsx` | `templates/pages/explore.html` + `web_views.explore_view` | Search query, category/language filters, sort selector, server pagination |
| `CollectionsPage.tsx` | `templates/pages/collections.html` + `web_views.collections_view` | Published collections grid |
| `CollectionDetailPage.tsx` | `templates/pages/collection_detail.html` + `web_views.collection_detail_view` | Ordered poems list matching `poem_ids` array |
| `PoemDetailPage.tsx` | `templates/pages/poem_detail.html` + `web_views.poem_detail_view` | Exact stanza preservation (`poem-stanzas`), engagement bar, reader notes, related poems |
| `AuthorsPage.tsx` | `templates/pages/authors.html` + `web_views.authors_view` | Approved authors directory with follow toggles |
| `AuthorProfilePage.tsx` | `templates/pages/author_profile.html` + `web_views.author_profile_view` | Author bio, metadata, follow button, published poems & collections |
| `AuthPage.tsx` | `templates/accounts/auth.html` + `web_views.auth_view` | Pure Django email/password sign-in & registration + optional Google OAuth (`django-allauth`) |
| `ReaderDashboardPage.tsx` | `templates/dashboards/reader_dashboard.html` + `web_views.reader_dashboard_view` | Saved, liked, following, reading history, notifications, profile edit, author apply |
| `AuthorStudioPage.tsx` | `templates/dashboards/author_studio.html` + `web_views.author_studio_view` | Overview KPIs, stanza-preserving composer, poems CRUD, collections, Book/About settings |
| `AuthorAnalyticsDashboard.tsx` | `templates/dashboards/author_analytics.html` + `web_views.author_analytics_view` | 30-day rollups, KPI totals, top poems, anonymous visitors, CSV export link |
| `AdminDashboardPage.tsx` | `templates/dashboards/admin_dashboard.html` + `web_views.admin_dashboard_view` | Applications, users, poem flags, reports, categories, contact inbox, subscribers |
| `Categories` | `templates/pages/categories.html` + `web_views.categories_view` | Dynamic theme counts from published poems |
| `Daily Verse` | `templates/pages/daily_verse.html` + `web_views.daily_verse_view` | Admin-flagged daily verse or deterministic daily rotation |
| `About` | `templates/pages/about.html` + `web_views.about_view` | Framed book card pulling from `SiteSettings(setting_id='book')` |
| `Contact` | `templates/pages/contact.html` + `web_views.contact_view` | Real DB persistence into `ContactMessage` |
| `Legal pages` | `templates/pages/legal.html` + `web_views.legal_view` | `privacy`, `terms`, `copyright`, `guidelines` |
| `WelcomeSplash.tsx` | `templates/components/welcome_splash.html` + `static/js/welcome_audio.js` | Pure Web Audio API wing flutter, Cmaj9 celesta, 4 lovebird chirps |
| `PostcardModal.tsx` | `templates/components/postcard_modal.html` + `static/js/postcard.js` | HTML5 Canvas generator: 8 templates, 4 fonts, 3 ratios, PNG/JPG export, share actions |
| `ReportModal.tsx` | `templates/components/report_modal.html` + `static/js/app.js` | CSRF-protected report submission to `/api/v1/reports/` |
| `Navbar.tsx` | `templates/components/navbar.html` + `static/js/app.js` | Sticky editorial header, reading progress bar, theme toggle, account dropdown |
| `Footer.tsx` | `templates/components/footer.html` | Navigation, legal links, newsletter subscription form |
| `ErrorBoundary.tsx` | `templates/base/error.html` + `custom_403/404/500_view` | Styled Django error pages replacing client ErrorBoundary |

## Visual Preservation & Assets

- **Design Tokens (`static/css/app.css`)**: Exact cream paper `#FAF7F2`, card `#FCF9F4`, linen `#F2ECE1`, ink `#1F1B18`, terracotta `#8C3B2B`, antique gold `#B49A68`, dark mode `#161412`, Cormorant Garamond + Lora + DM Sans, `.paper-grain`, `.book-cover-shadow`, `.gilded-rule`, rounded luxury surfaces, and CSS keyframe animations (`fleuron-breathe`, `page-reveal`, `bird-bob`, `wing-flap-l/r`, `toast-in`, reduced motion).
- **Tailwind CSS v4**: Loaded in `templates/base/base.html` via `@tailwindcss/browser@4` with `@custom-variant dark` for instant parity; for zero-CDN production builds, compile `static/css/app.css` with `@tailwindcss/cli` into `static/css/dist.css`.
- **Static Images (`static/images/`)**: Copied all 6 real image assets from `src/assets/images/` (`author_clara_vance_1796872837460.jpg`, `author_kabir_mehra_1796872838130.jpg`, `cover_nocturne_gold_1796872834922.jpg`, `cover_pressed_botanical_1796872835181.jpg`, `cover_quiet_window_1796872835541.jpg`, `hero_poetry_book_1796872834082.jpg`).

## Firebase Removal & Isolation

- Runtime `requirements/base.txt` has **zero Firebase packages**.
- `firebase-admin` lives solely in `requirements/migration.txt` for running the one-time read-only export script `scripts/export_firestore_readonly.py`.
- Authentication runs on pure Django `SessionAuthentication` (`AUTH_MODE=session`), with optional Google OAuth via `django-allauth[socialaccount]` when `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_SECRET` are set.
