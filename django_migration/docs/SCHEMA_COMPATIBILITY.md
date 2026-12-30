# Schema Compatibility Report — All 20 Firestore Collections

Every collection from `firebase-blueprint.json` and `firestore.rules` is mapped below. Original string document IDs are preserved as primary keys (`CharField(primary_key=True)`), and `createdAt`/`updatedAt` fields avoid `auto_now`/`auto_now_add` so historical UTC timestamps import verbatim.

## Collection-to-Model Mapping (20/20)

| # | Firestore Collection | Primary Key Pattern | Django App & Model | DB Table | Access Policy |
|---|---|---|---|---|---|
| 1 | `admins` | `{uid}` | `core.AdminRecord` | `sv_admins` | Admin only |
| 2 | `siteSettings` | `'book'` (singleton) | `core.SiteSettings` | `sv_site_settings` | Public GET, Admin PUT/PATCH |
| 3 | `users` | `{uid}` (Firebase UID) | `authentication.User` | `sv_users` | Owner/Admin only (PII) |
| 4 | `authorProfiles` | `{uid}` | `authors.AuthorProfile` | `sv_author_profiles` | Public when approved, Owner edit, Admin review |
| 5 | `authorApplications` | `{uid}` | `authors.AuthorApplicationPrivate` | `sv_author_applications` | Owner/Admin only (PII) |
| 6 | `categories` | `cat_{slug}` | `poetry.Category` | `sv_categories` | Public GET, Admin write |
| 7 | `poems` | `{poemId}` | `poetry.Poem` | `sv_poems` | Public published GET, Admin CRUD, Public `+1` share |
| 8 | `collections` | `{collectionId}` | `poetry.Collection` + `CollectionPoem` | `sv_collections`, `sv_collection_poems` | Public published GET, Admin CRUD |
| 9 | `bookmarks` | `{readerId}_{poemId}` | `engagement.Bookmark` | `sv_bookmarks` | Owner atomic toggle |
| 10 | `likes` | `{readerId}_{poemId}` | `engagement.Like` | `sv_likes` | Public count aggregate, Owner atomic toggle |
| 11 | `follows` | `{readerId}_{authorId}` | `engagement.Follow` | `sv_follows` | Owner atomic toggle |
| 12 | `readingHistory` | `{readerId}_{poemId}` | `engagement.ReadingHistory` | `sv_reading_history` | Owner upsert + `viewCount +1` |
| 13 | `comments` | `{commentId}` | `engagement.Comment` | `sv_comments` | Public visible GET, Auth create, Owner/Admin delete, Admin hide |
| 14 | `notifications` | `{notificationId}` | `engagement.Notification` | `sv_notifications` | Recipient read/mark-read |
| 15 | `reports` | `{reportId}` | `moderation.Report` | `sv_reports` | Auth create, Admin read/resolve |
| 16 | `newsletterSubscribers` | `{subId}` | `moderation.NewsletterSubscriber` | `sv_newsletter_subscribers` | Public throttled POST, Admin read/delete (PII) |
| 17 | `contactMessages` | `{msgId}` | `moderation.ContactMessage` | `sv_contact_messages` | Public throttled POST, Admin read/delete (PII) |
| 18 | `analyticsVisitors` | `{visitorId}` (8–64 opaque) | `analytics.AnalyticsVisitor` | `sv_analytics_visitors` | Public write (`+1`), Admin read only |
| 19 | `analyticsPoemViews` | `{visitorId}_{poemId}` | `analytics.AnalyticsPoemView` | `sv_analytics_poem_views` | Public write (`+1`, `0..300s`), Admin read only |
| 20 | `analyticsDaily` | `YYYY-MM-DD` | `analytics.AnalyticsDaily` | `sv_analytics_daily` | Public rollup (`+1`, `0..300s`), Admin read/CSV export |

## Discovered Discrepancies: `firebase-blueprint.json` vs `firestore.rules`

To prevent data truncation during migration, Django DB column lengths use the **superset (wider)** limit while documenting both sources:

| Field | `firebase-blueprint.json` | `firestore.rules` | Django DB `max_length` |
|---|---|---|---|
| `siteSettings.authorName` | `2..100` | `1..120` | `120` (`MinLengthValidator(1)`) |
| `siteSettings.authorSubtitle` | `<=160` | `<=200` | `200` |
| `siteSettings.aboutHeading` | `2..140` | `1..120` | `140` (`MinLengthValidator(1)`) |
| `siteSettings.aboutBio` | `20..4000` | `10..3000` | `4000` (`MinLengthValidator(10)`) |
| `siteSettings.bookBrief` | `10..1000` | `5..800` | `1000` (`MinLengthValidator(5)`) |
| `siteSettings.linkedinUrl` | `5..300` | `<=400` | `400` |
| `authorProfiles.language` | No minLength | `>=2` | `40` (`MinLengthValidator(2)`) |

## Non-Destructive Handling of Loose Foreign Keys

In Firestore, historical documents (e.g., a `like`, `bookmark`, `comment`, or `poem`) can outlive a deleted parent doc. All relational FKs pointing to `User`, `AuthorProfile`, or `Poem` use `null=True, blank=True, on_delete=SET_NULL/CASCADE, db_constraint=False` while keeping the raw Firestore ID column (`authorId`, `poemId`, `readerId`) indexed and untouched. `scripts/validate_migration.py` reports any orphan IDs as a non-blocking advisory.

## Ordered Collection Membership (`collections.poemIds`)

Firestore stores `poemIds` as an ordered array of strings. Django preserves **both**:
1. Exact JSON array snapshot in `Collection.poem_ids` (`poemIds`).
2. Normalized ordered join rows in `CollectionPoem(collection, poem, position)` synchronized atomically on create/update and import.
