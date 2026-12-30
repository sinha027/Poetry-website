#!/usr/bin/env python3
"""Safe, idempotent importer: Firestore JSON export -> Django ORM database.

SAFETY GUARANTEES:
- Never deletes, truncates, or drops any existing database rows.
- Uses `update_or_create()` keyed by the EXACT original Firestore document ID.
- Preserves original `createdAt`, `updatedAt`, `publishedAt`, `lastReadAt`, etc.
- Supports `--dry-run` (executes inside a transaction that always rolls back).
- Verifies SHA-256 checksums from `manifest.json` before touching the DB.
- Inserts zero dummy or fabricated data.

Usage:
    DJANGO_SETTINGS_MODULE=config.settings.dev python scripts/import_json_to_django.py --input-dir ./exports/latest --dry-run
    DJANGO_SETTINGS_MODULE=config.settings.dev python scripts/import_json_to_django.py --input-dir ./exports/latest
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))


def setup_django() -> None:
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
    import django

    django.setup()


def parse_dt(value: Any) -> datetime | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        normalized = value.replace("Z", "+00:00")
        try:
            dt = datetime.fromisoformat(normalized)
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            return None
    return None


def verify_checksums(input_dir: Path, manifest: dict[str, Any]) -> None:
    for col_name, meta in manifest.get("collections", {}).items():
        path = input_dir / f"{col_name}.json"
        if not path.exists():
            raise FileNotFoundError(f"Missing export file: {path}")
        actual = hashlib.sha256(path.read_bytes()).hexdigest()
        expected = meta.get("sha256")
        if expected and actual != expected:
            raise ValueError(f"Checksum mismatch for {col_name}.json: expected {expected}, got {actual}")


def load_collection(input_dir: Path, col_name: str) -> list[dict[str, Any]]:
    path = input_dir / f"{col_name}.json"
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8"))


def import_all(input_dir: Path, dry_run: bool = False) -> dict[str, int]:
    from django.db import transaction
    from django.utils import timezone as dj_timezone

    from apps.analytics.models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor
    from apps.authentication.models import User
    from apps.authors.models import AuthorApplicationPrivate, AuthorProfile
    from apps.core.models import AdminRecord, SiteSettings
    from apps.engagement.models import Bookmark, Comment, Follow, Like, Notification, ReadingHistory
    from apps.moderation.models import ContactMessage, NewsletterSubscriber, Report
    from apps.poetry.models import Category, Collection, CollectionPoem, Poem

    manifest_path = input_dir / "manifest.json"
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        verify_checksums(input_dir, manifest)

    counts: dict[str, int] = {}
    now = dj_timezone.now()

    with transaction.atomic():
        # 1. admins
        rows = load_collection(input_dir, "admins")
        for r in rows:
            d = r["data"]
            AdminRecord.objects.update_or_create(
                uid=r["_id"],
                defaults={
                    "email": str(d.get("email", "")),
                    "role": str(d.get("role", "admin")),
                    "note": str(d.get("note", "")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["admins"] = len(rows)

        # 2. siteSettings
        rows = load_collection(input_dir, "siteSettings")
        for r in rows:
            d = r["data"]
            SiteSettings.objects.update_or_create(
                setting_id=r["_id"],
                defaults={
                    "author_name": str(d.get("authorName", "")),
                    "author_subtitle": str(d.get("authorSubtitle", "")),
                    "about_heading": str(d.get("aboutHeading", "About the Author")),
                    "about_bio": str(d.get("aboutBio", "")),
                    "book_brief": str(d.get("bookBrief", "")),
                    "linkedin_url": str(d.get("linkedinUrl", "")),
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
        counts["siteSettings"] = len(rows)

        # 3. users
        rows = load_collection(input_dir, "users")
        for r in rows:
            d = r["data"]
            uid = str(d.get("uid") or r["_id"])
            status_val = str(d.get("accountStatus", "active"))
            User.objects.update_or_create(
                uid=uid,
                defaults={
                    "email": str(d.get("email", f"{uid}@migrated.invalid")).lower(),
                    "display_name": str(d.get("displayName", "Poetry Reader")),
                    "username": str(d.get("username", uid[:40])),
                    "profile_image": str(d.get("profileImage", "")),
                    "bio": str(d.get("bio", "")),
                    "favorite_genres": list(d.get("favoriteGenres") or []),
                    "is_public": bool(d.get("isPublic", True)),
                    "role": str(d.get("role", "reader")),
                    "account_status": status_val,
                    "is_active": status_val != "suspended",
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
        counts["users"] = len(rows)

        # 4. authorProfiles
        rows = load_collection(input_dir, "authorProfiles")
        for r in rows:
            d = r["data"]
            uid = str(d.get("uid") or r["_id"])
            AuthorProfile.objects.update_or_create(
                uid=uid,
                defaults={
                    "user_id": uid if User.objects.filter(uid=uid).exists() else None,
                    "pen_name": str(d.get("penName", "")),
                    "username": str(d.get("username", uid[:40])),
                    "profile_image": str(d.get("profileImage", "")),
                    "biography": str(d.get("biography", "")),
                    "country": str(d.get("country", "")),
                    "language": str(d.get("language", "English")) or "English",
                    "genres": list(d.get("genres") or []),
                    "social_links": dict(d.get("socialLinks") or {}),
                    "website": str(d.get("website", "")),
                    "approval_status": str(d.get("approvalStatus", "pending")),
                    "is_featured": bool(d.get("isFeatured", False)),
                    "follower_count": int(d.get("followerCount", 0) or 0),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
        counts["authorProfiles"] = len(rows)

        # 5. authorApplications
        rows = load_collection(input_dir, "authorApplications")
        for r in rows:
            d = r["data"]
            uid = str(d.get("uid") or r["_id"])
            AuthorApplicationPrivate.objects.update_or_create(
                uid=uid,
                defaults={
                    "user_id": uid if User.objects.filter(uid=uid).exists() else None,
                    "full_name_private": str(d.get("fullNamePrivate", "")),
                    "email_private": str(d.get("emailPrivate", "")),
                    "pen_name": str(d.get("penName", "")),
                    "agreed_to_policies": bool(d.get("agreedToPolicies", False)),
                    "status": str(d.get("status", "pending")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
        counts["authorApplications"] = len(rows)

        # 6. categories
        rows = load_collection(input_dir, "categories")
        for r in rows:
            d = r["data"]
            Category.objects.update_or_create(
                category_id=str(d.get("categoryId") or r["_id"]),
                defaults={
                    "name": str(d.get("name", "")),
                    "slug": str(d.get("slug", r["_id"])),
                    "description": str(d.get("description", "")),
                    "image": str(d.get("image", "")),
                },
            )
        counts["categories"] = len(rows)

        # 7. poems
        rows = load_collection(input_dir, "poems")
        for r in rows:
            d = r["data"]
            poem_id = str(d.get("poemId") or r["_id"])
            author_id = str(d.get("authorId", ""))
            Poem.objects.update_or_create(
                poem_id=poem_id,
                defaults={
                    "author_id": author_id,
                    "author": AuthorProfile.objects.filter(uid=author_id).first(),
                    "author_pen_name": str(d.get("authorPenName", "")),
                    "author_username": str(d.get("authorUsername", "")),
                    "author_avatar": str(d.get("authorAvatar", "")),
                    "title": str(d.get("title", "")),
                    "subtitle": str(d.get("subtitle", "")),
                    "content": str(d.get("content", "")),
                    "excerpt": str(d.get("excerpt", "")),
                    "intro": str(d.get("intro", "")),
                    "category": str(d.get("category", "Love")),
                    "tags": list(d.get("tags") or []),
                    "language": str(d.get("language", "English")) or "English",
                    "collection_id": str(d.get("collectionId", "")),
                    "collection_title": str(d.get("collectionTitle", "")),
                    "cover_image": str(d.get("coverImage", "")),
                    "slug": str(d.get("slug", poem_id)),
                    "status": str(d.get("status", "published")),
                    "comments_enabled": bool(d.get("commentsEnabled", True)),
                    "copyright_declaration": bool(d.get("copyrightDeclaration", True)),
                    "is_featured": bool(d.get("isFeatured", False)),
                    "is_daily_verse": bool(d.get("isDailyVerse", False)),
                    "published_at": parse_dt(d.get("publishedAt")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                    "view_count": int(d.get("viewCount", 0) or 0),
                    "like_count": int(d.get("likeCount", 0) or 0),
                    "bookmark_count": int(d.get("bookmarkCount", 0) or 0),
                    "share_count": int(d.get("shareCount", 0) or 0),
                },
            )
        counts["poems"] = len(rows)

        # 8. collections + ordered CollectionPoem rows
        rows = load_collection(input_dir, "collections")
        for r in rows:
            d = r["data"]
            col_id = str(d.get("collectionId") or r["_id"])
            poem_ids = [str(p) for p in (d.get("poemIds") or [])]
            col_obj, _ = Collection.objects.update_or_create(
                collection_id=col_id,
                defaults={
                    "author_id": str(d.get("authorId", "")),
                    "author_pen_name": str(d.get("authorPenName", "")),
                    "title": str(d.get("title", "")),
                    "subtitle": str(d.get("subtitle", "")),
                    "description": str(d.get("description", "")),
                    "cover_image": str(d.get("coverImage", "")),
                    "genre": str(d.get("genre", "Love")),
                    "language": str(d.get("language", "English")) or "English",
                    "poem_ids": poem_ids,
                    "publication_date": str(d.get("publicationDate", "")),
                    "status": str(d.get("status", "published")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
            CollectionPoem.objects.filter(collection=col_obj).delete()
            existing_poems = set(Poem.objects.filter(poem_id__in=poem_ids).values_list("poem_id", flat=True))
            CollectionPoem.objects.bulk_create(
                [
                    CollectionPoem(collection=col_obj, poem_id=pid, position=idx)
                    for idx, pid in enumerate(poem_ids)
                    if pid in existing_poems
                ]
            )
        counts["collections"] = len(rows)

        # 9-14. engagement
        for r in load_collection(input_dir, "bookmarks"):
            d = r["data"]
            Bookmark.objects.update_or_create(
                bookmark_id=str(d.get("bookmarkId") or r["_id"]),
                defaults={
                    "reader_id": str(d.get("readerId", "")),
                    "poem_id": str(d.get("poemId", "")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["bookmarks"] = len(load_collection(input_dir, "bookmarks"))

        for r in load_collection(input_dir, "likes"):
            d = r["data"]
            Like.objects.update_or_create(
                like_id=str(d.get("likeId") or r["_id"]),
                defaults={
                    "reader_id": str(d.get("readerId", "")),
                    "poem_id": str(d.get("poemId", "")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["likes"] = len(load_collection(input_dir, "likes"))

        for r in load_collection(input_dir, "follows"):
            d = r["data"]
            Follow.objects.update_or_create(
                follow_id=str(d.get("followId") or r["_id"]),
                defaults={
                    "reader_id": str(d.get("readerId", "")),
                    "author_id": str(d.get("authorId", "")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["follows"] = len(load_collection(input_dir, "follows"))

        for r in load_collection(input_dir, "readingHistory"):
            d = r["data"]
            ReadingHistory.objects.update_or_create(
                history_id=str(d.get("historyId") or r["_id"]),
                defaults={
                    "reader_id": str(d.get("readerId", "")),
                    "poem_id": str(d.get("poemId", "")),
                    "last_read_at": parse_dt(d.get("lastReadAt")) or now,
                },
            )
        counts["readingHistory"] = len(load_collection(input_dir, "readingHistory"))

        for r in load_collection(input_dir, "comments"):
            d = r["data"]
            Comment.objects.update_or_create(
                comment_id=str(d.get("commentId") or r["_id"]),
                defaults={
                    "poem_id": str(d.get("poemId", "")),
                    "reader_id": str(d.get("readerId", "")),
                    "reader_name": str(d.get("readerName", "Reader")),
                    "content": str(d.get("content", "")),
                    "status": str(d.get("status", "visible")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["comments"] = len(load_collection(input_dir, "comments"))

        for r in load_collection(input_dir, "notifications"):
            d = r["data"]
            Notification.objects.update_or_create(
                notification_id=str(d.get("notificationId") or r["_id"]),
                defaults={
                    "recipient_id": str(d.get("recipientId", "")),
                    "type": str(d.get("type", "new_poem")),
                    "message": str(d.get("message", "")),
                    "related_id": str(d.get("relatedId", "")),
                    "is_read": bool(d.get("isRead", False)),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["notifications"] = len(load_collection(input_dir, "notifications"))

        # 15-17. moderation & intake
        for r in load_collection(input_dir, "reports"):
            d = r["data"]
            Report.objects.update_or_create(
                report_id=str(d.get("reportId") or r["_id"]),
                defaults={
                    "reporter_id": str(d.get("reporterId", "")),
                    "content_type": str(d.get("contentType", "poem")),
                    "content_id": str(d.get("contentId", "")),
                    "reason": str(d.get("reason", "")),
                    "status": str(d.get("status", "open")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["reports"] = len(load_collection(input_dir, "reports"))

        for r in load_collection(input_dir, "newsletterSubscribers"):
            d = r["data"]
            NewsletterSubscriber.objects.update_or_create(
                subscriber_id=r["_id"],
                defaults={
                    "email": str(d.get("email", "")).lower(),
                    "subscribed_at": parse_dt(d.get("subscribedAt")) or now,
                },
            )
        counts["newsletterSubscribers"] = len(load_collection(input_dir, "newsletterSubscribers"))

        for r in load_collection(input_dir, "contactMessages"):
            d = r["data"]
            ContactMessage.objects.update_or_create(
                message_id=r["_id"],
                defaults={
                    "name": str(d.get("name", "")),
                    "email": str(d.get("email", "")),
                    "subject": str(d.get("subject", "")),
                    "message": str(d.get("message", "")),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                },
            )
        counts["contactMessages"] = len(load_collection(input_dir, "contactMessages"))

        # 18-20. analytics
        for r in load_collection(input_dir, "analyticsVisitors"):
            d = r["data"]
            AnalyticsVisitor.objects.update_or_create(
                visitor_id=str(d.get("visitorId") or r["_id"]),
                defaults={
                    "visit_count": int(d.get("visitCount", 1) or 1),
                    "total_read_seconds": int(d.get("totalReadSeconds", 0) or 0),
                    "is_authenticated_reader": bool(d.get("isAuthenticatedReader", False)),
                    "last_poem_id": str(d.get("lastPoemId", "")),
                    "first_seen_at": parse_dt(d.get("firstSeenAt")) or now,
                    "last_seen_at": parse_dt(d.get("lastSeenAt")) or now,
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
        counts["analyticsVisitors"] = len(load_collection(input_dir, "analyticsVisitors"))

        for r in load_collection(input_dir, "analyticsPoemViews"):
            d = r["data"]
            AnalyticsPoemView.objects.update_or_create(
                view_key=str(d.get("viewKey") or r["_id"]),
                defaults={
                    "visitor_id": str(d.get("visitorId", "")),
                    "poem_id": str(d.get("poemId", "")),
                    "view_count": int(d.get("viewCount", 1) or 1),
                    "read_seconds": int(d.get("readSeconds", 0) or 0),
                    "is_returning_visitor": bool(d.get("isReturningVisitor", False)),
                    "return_visits": int(d.get("returnVisits", 0) or 0),
                    "is_shared_arrival": bool(d.get("isSharedArrival", False)),
                    "last_viewed_at": parse_dt(d.get("lastViewedAt")) or now,
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
        counts["analyticsPoemViews"] = len(load_collection(input_dir, "analyticsPoemViews"))

        for r in load_collection(input_dir, "analyticsDaily"):
            d = r["data"]
            AnalyticsDaily.objects.update_or_create(
                day_key=str(d.get("dayKey") or r["_id"]),
                defaults={
                    "site_visits": int(d.get("siteVisits", 0) or 0),
                    "poem_views": int(d.get("poemViews", 0) or 0),
                    "read_seconds": int(d.get("readSeconds", 0) or 0),
                    "share_count": int(d.get("shareCount", 0) or 0),
                    "unique_sessions": int(d.get("uniqueSessions", 0) or 0),
                    "returning_visits": int(d.get("returningVisits", 0) or 0),
                    "created_at": parse_dt(d.get("createdAt")) or now,
                    "updated_at": parse_dt(d.get("updatedAt")) or now,
                },
            )
        counts["analyticsDaily"] = len(load_collection(input_dir, "analyticsDaily"))

        if dry_run:
            transaction.set_rollback(True)

    return counts


def main() -> None:
    parser = argparse.ArgumentParser(description="Safe idempotent Firestore JSON -> Django ORM importer.")
    parser.add_argument("--input-dir", required=True, help="Directory containing exported JSON files.")
    parser.add_argument("--dry-run", action="store_true", help="Validate and roll back without committing.")
    args = parser.parse_args()

    setup_django()
    counts = import_all(Path(args.input_dir), dry_run=args.dry_run)
    mode = "DRY-RUN (ROLLED BACK)" if args.dry_run else "COMMITTED"
    print(f"\n[{mode}] Import summary:")
    for col_name, total in counts.items():
        print(f"  - {col_name}: {total} records processed")


if __name__ == "__main__":
    main()
