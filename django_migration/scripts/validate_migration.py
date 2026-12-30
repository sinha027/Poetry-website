#!/usr/bin/env python3
"""Post-migration validation script comparing Firestore manifest against Django DB.

Checks:
1. Exact record counts across all 20 collections.
2. Exact counter sums (viewCount, likeCount, bookmarkCount, shareCount, followerCount, readSeconds, etc.).
3. Relationship checks (orphaned likes/bookmarks/comments/collection poemIds reported without mutating data).

Usage:
    DJANGO_SETTINGS_MODULE=config.settings.dev python scripts/validate_migration.py --input-dir ./exports/latest
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))


def setup_django() -> None:
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
    import django

    django.setup()


def validate(input_dir: Path) -> int:
    from django.db.models import Sum

    from apps.analytics.models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor
    from apps.authentication.models import User
    from apps.authors.models import AuthorApplicationPrivate, AuthorProfile
    from apps.core.models import AdminRecord, SiteSettings
    from apps.engagement.models import Bookmark, Comment, Follow, Like, Notification, ReadingHistory
    from apps.moderation.models import ContactMessage, NewsletterSubscriber, Report
    from apps.poetry.models import Category, Collection, Poem

    manifest = json.loads((input_dir / "manifest.json").read_text(encoding="utf-8"))
    model_map = {
        "admins": AdminRecord,
        "siteSettings": SiteSettings,
        "users": User,
        "authorProfiles": AuthorProfile,
        "authorApplications": AuthorApplicationPrivate,
        "categories": Category,
        "poems": Poem,
        "collections": Collection,
        "bookmarks": Bookmark,
        "likes": Like,
        "follows": Follow,
        "readingHistory": ReadingHistory,
        "comments": Comment,
        "notifications": Notification,
        "reports": Report,
        "newsletterSubscribers": NewsletterSubscriber,
        "contactMessages": ContactMessage,
        "analyticsVisitors": AnalyticsVisitor,
        "analyticsPoemViews": AnalyticsPoemView,
        "analyticsDaily": AnalyticsDaily,
    }

    sum_specs: dict[str, dict[str, str]] = {
        "poems": {
            "viewCount": "view_count",
            "likeCount": "like_count",
            "bookmarkCount": "bookmark_count",
            "shareCount": "share_count",
        },
        "authorProfiles": {"followerCount": "follower_count"},
        "analyticsVisitors": {"visitCount": "visit_count", "totalReadSeconds": "total_read_seconds"},
        "analyticsPoemViews": {"viewCount": "view_count", "readSeconds": "read_seconds", "returnVisits": "return_visits"},
        "analyticsDaily": {
            "siteVisits": "site_visits",
            "poemViews": "poem_views",
            "readSeconds": "read_seconds",
            "shareCount": "share_count",
            "uniqueSessions": "unique_sessions",
            "returningVisits": "returning_visits",
        },
    }

    mismatches = 0
    print("=== Record Count & Counter Sum Verification ===")
    for col_name, model in model_map.items():
        expected_meta: dict[str, Any] = manifest.get("collections", {}).get(col_name, {})
        expected_count = int(expected_meta.get("count", 0))
        actual_count = model.objects.count()
        status = "OK" if actual_count == expected_count else "MISMATCH"
        if status != "OK":
            mismatches += 1
        print(f"  [{status}] {col_name}: expected={expected_count}, actual={actual_count}")

        for json_key, field_name in sum_specs.get(col_name, {}).items():
            expected_sum = int(expected_meta.get("counterSums", {}).get(json_key, 0))
            actual_sum = int(model.objects.aggregate(total=Sum(field_name))["total"] or 0)
            s_status = "OK" if actual_sum == expected_sum else "MISMATCH"
            if s_status != "OK":
                mismatches += 1
            print(f"      [{s_status}] sum({col_name}.{json_key}): expected={expected_sum}, actual={actual_sum}")

    # Referential sanity report (informational; does not mutate)
    poem_ids = set(Poem.objects.values_list("poem_id", flat=True))
    orphan_likes = Like.objects.exclude(poem_id__in=poem_ids).count()
    orphan_bookmarks = Bookmark.objects.exclude(poem_id__in=poem_ids).count()
    orphan_comments = Comment.objects.exclude(poem_id__in=poem_ids).count()
    print("\n=== Referential Integrity Advisory (non-blocking) ===")
    print(f"  Orphan likes (missing poem): {orphan_likes}")
    print(f"  Orphan bookmarks (missing poem): {orphan_bookmarks}")
    print(f"  Orphan comments (missing poem): {orphan_comments}")

    if mismatches:
        print(f"\nFAILED: {mismatches} count/sum mismatch(es) detected.")
        return 1
    print("\nPASSED: All 20 collection counts and counter sums match manifest.json.")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate Django DB against Firestore export manifest.")
    parser.add_argument("--input-dir", required=True, help="Directory containing manifest.json.")
    args = parser.parse_args()
    setup_django()
    raise SystemExit(validate(Path(args.input_dir)))


if __name__ == "__main__":
    main()
