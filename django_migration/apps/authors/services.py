"""Business intelligence, analytics, moderation, notification, and export services
for the Magical Love Author Command Center.

Strict accuracy & privacy guarantees:
- Zero fabricated historical data: metrics come exclusively from recorded rows.
- Zero private PII exposed to authors (never returns emails, phones, passwords, or IPs).
- Strict author isolation: every query filters by the authenticated author's UID.
- CSV export neutralizes spreadsheet formula injection.
- PDF export uses ReportLab when available, with a valid minimal pure-Python PDF fallback.
"""
from __future__ import annotations

import csv
import io
import statistics
import time
import uuid
from collections import Counter, defaultdict
from datetime import date, datetime, time as dt_time, timedelta, timezone as dt_timezone

from django.core.cache import cache
from django.db import transaction
from django.db.models import Count, F, Max, Q, Sum
from django.utils import timezone

from apps.analytics.models import (
    AnalyticsDaily,
    AnalyticsPoemView,
    DeviceCategory,
    InteractionEventType,
    PoemShare,
    PoemView,
    ReaderInteraction,
    ReadingProgress,
    ReadingSession,
)
from apps.authentication.models import AccountStatus, User
from apps.core.permissions import is_platform_admin
from apps.core.utils import truncate_string
from apps.engagement.models import (
    Bookmark,
    Comment,
    CommentReply,
    CommentStatus,
    Follow,
    Like,
    Notification,
    NotificationType,
)
from apps.moderation.models import (
    AuthorAuditLog,
    AuthorReaderRestriction,
    ModerationAction,
    ModerationRequest,
    ModerationRequestStatus,
    ModerationRequestType,
    RestrictionStatus,
    RestrictionType,
)
from apps.poetry.models import Collection, Poem, PoemRevision, PoemStatus

from .models import AuthorNotificationPreference, AuthorPermissions, AuthorProfile
from .permissions import get_author_notification_prefs, get_author_permissions

VIEW_MILESTONES = (10, 50, 100, 250, 500, 1000, 2500, 5000, 10000)
POPULAR_LIKE_MILESTONES = (10, 25, 50, 100, 250, 500, 1000)

DATE_PRESETS = [
    ("today", "Today"),
    ("yesterday", "Yesterday"),
    ("7d", "Last 7 days"),
    ("30d", "Last 30 days"),
    ("90d", "Last 90 days"),
    ("6m", "Last 6 months"),
    ("12m", "Last 12 months"),
    ("all", "All time"),
    ("custom", "Custom range"),
]


# ---------------------------------------------------------------------------
# Date range resolution (consistent UTC timezone handling)
# ---------------------------------------------------------------------------

def resolve_date_range(
    preset: str = "30d",
    start_str: str = "",
    end_str: str = "",
) -> tuple[datetime | None, datetime | None, str]:
    """Return `(start_dt, end_dt, normalized_preset)` in UTC."""
    now = timezone.now().astimezone(dt_timezone.utc)
    today = now.date()
    key = (preset or "30d").strip().lower()

    def _day_start(d: date) -> datetime:
        return datetime.combine(d, dt_time.min, tzinfo=dt_timezone.utc)

    def _day_end(d: date) -> datetime:
        return datetime.combine(d, dt_time.max, tzinfo=dt_timezone.utc)

    if key == "today":
        return _day_start(today), _day_end(today), "today"
    if key == "yesterday":
        y = today - timedelta(days=1)
        return _day_start(y), _day_end(y), "yesterday"
    if key == "7d":
        return _day_start(today - timedelta(days=6)), _day_end(today), "7d"
    if key == "30d":
        return _day_start(today - timedelta(days=29)), _day_end(today), "30d"
    if key == "90d":
        return _day_start(today - timedelta(days=89)), _day_end(today), "90d"
    if key == "6m":
        return _day_start(today - timedelta(days=182)), _day_end(today), "6m"
    if key == "12m":
        return _day_start(today - timedelta(days=364)), _day_end(today), "12m"
    if key == "custom":
        try:
            s_date = date.fromisoformat(start_str) if start_str else today - timedelta(days=29)
            e_date = date.fromisoformat(end_str) if end_str else today
            if s_date > e_date:
                s_date, e_date = e_date, s_date
            return _day_start(s_date), _day_end(e_date), "custom"
        except ValueError:
            return _day_start(today - timedelta(days=29)), _day_end(today), "30d"
    return None, None, "all"


def _apply_dt_range(qs, field: str, start_dt: datetime | None, end_dt: datetime | None):
    if start_dt is not None:
        qs = qs.filter(**{f"{field}__gte": start_dt})
    if end_dt is not None:
        qs = qs.filter(**{f"{field}__lte": end_dt})
    return qs


def _safe_csv_cell(value) -> str:
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def _public_reader_map(reader_ids: set[str] | list[str]) -> dict[str, dict]:
    """Return strictly non-PII public reader identity summaries."""
    ids = {str(r) for r in reader_ids if r}
    if not ids:
        return {}
    users = User.objects.filter(uid__in=ids).only(
        "uid", "display_name", "username", "profile_image", "is_public", "role", "account_status"
    )
    out = {}
    for u in users:
        out[u.uid] = {
            "uid": u.uid,
            "display_name": u.display_name if u.is_public else "Private Reader",
            "username": u.username if u.is_public else "",
            "profile_image": u.profile_image if u.is_public else "",
            "is_public": u.is_public,
            "role": u.role,
            "account_status": u.account_status,
            "profile_url": f"/authors/{u.username}/" if (u.is_public and u.role == "author" and u.username) else "",
        }
    return out


# ---------------------------------------------------------------------------
# Audit & Notification helpers
# ---------------------------------------------------------------------------

def log_author_audit(
    *,
    author_id: str,
    actor,
    action: str,
    resource_type: str,
    resource_id: str,
    details: dict | None = None,
) -> AuthorAuditLog:
    role = "admin" if is_platform_admin(actor) else "author"
    return AuthorAuditLog.objects.create(
        log_id=f"aud_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:6]}",
        author_id=str(author_id),
        actor_id=str(getattr(actor, "pk", "") or author_id),
        actor_role=role,
        action=truncate_string(action, 64),
        resource_type=truncate_string(resource_type, 32),
        resource_id=truncate_string(resource_id, 128),
        details=details or {},
        created_at=timezone.now(),
    )


def log_moderation_action(
    *,
    actor,
    action: str,
    target_type: str,
    target_id: str,
    target_reader_id: str = "",
    poem_id: str = "",
    reason: str = "",
    metadata: dict | None = None,
) -> ModerationAction:
    role = "admin" if is_platform_admin(actor) else "author"
    return ModerationAction.objects.create(
        action_id=f"modact_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:6]}",
        actor_id=str(getattr(actor, "pk", "")),
        actor_role=role,
        action=truncate_string(action, 48),
        target_type=truncate_string(target_type, 32),
        target_id=truncate_string(target_id, 128),
        target_reader_id=truncate_string(target_reader_id, 128),
        poem_id=truncate_string(poem_id, 128),
        reason=truncate_string(reason, 800),
        metadata=metadata or {},
        created_at=timezone.now(),
    )


def send_author_notification(
    *,
    author_id: str,
    notif_type: str,
    message: str,
    related_id: str = "",
    dedup_key: str = "",
    bypass_prefs: bool = False,
) -> Notification | None:
    """Create or aggregate an author notification respecting preferences."""
    if not author_id:
        return None
    author = AuthorProfile.objects.filter(uid=author_id).first()
    if author and not bypass_prefs:
        prefs = get_author_notification_prefs(author)
        if prefs.frequency == "off":
            return None
        type_pref_map = {
            NotificationType.LIKE: prefs.notify_likes,
            NotificationType.BOOKMARK: prefs.notify_bookmarks,
            NotificationType.COMMENT: prefs.notify_comments,
            NotificationType.COMMENT_REPLY: prefs.notify_comments,
            NotificationType.NEW_FOLLOWER: prefs.notify_follows,
            NotificationType.VIEW_MILESTONE: prefs.notify_milestones,
            NotificationType.POPULAR_MILESTONE: prefs.notify_milestones,
            NotificationType.COMMENT_REPORT: prefs.notify_moderation,
            NotificationType.MODERATION_ACTION: prefs.notify_moderation,
            NotificationType.ACCOUNT_RESTRICTION: prefs.notify_moderation,
            NotificationType.ADMIN_MESSAGE: prefs.notify_admin_messages,
        }
        if not type_pref_map.get(notif_type, True):
            return None

        # Aggregate repetitive like/bookmark events within the last 60 minutes
        if prefs.aggregate_repetitive and notif_type in {
            NotificationType.LIKE,
            NotificationType.BOOKMARK,
            NotificationType.READER_INTERACTION,
        }:
            window_start = timezone.now() - timedelta(minutes=60)
            recent = Notification.objects.filter(
                recipient_id=author_id,
                type=notif_type,
                related_id=related_id,
                is_read=False,
                created_at__gte=window_start,
            ).first()
            if recent:
                recent.message = truncate_string(message, 320)
                recent.created_at = timezone.now()
                recent.save(update_fields=["message", "created_at"])
                return recent

    nid = dedup_key or f"notif_{notif_type}_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
    obj, _ = Notification.objects.update_or_create(
        notification_id=nid[:320],
        defaults={
            "recipient_id": author_id,
            "type": notif_type,
            "message": truncate_string(message, 320),
            "related_id": truncate_string(related_id, 128),
            "is_read": False,
            "created_at": timezone.now(),
        },
    )
    return obj


def maybe_emit_poem_milestones(poem: Poem) -> None:
    """Emit milestone notifications when real view/like counts cross thresholds."""
    if not poem.author_id:
        return
    for threshold in VIEW_MILESTONES:
        if poem.view_count >= threshold:
            dedup = f"milestone_view_{poem.poem_id}_{threshold}"
            if not Notification.objects.filter(notification_id=dedup).exists():
                send_author_notification(
                    author_id=poem.author_id,
                    notif_type=NotificationType.VIEW_MILESTONE,
                    message=f'Milestone reached: "{truncate_string(poem.title, 70)}" passed {threshold:,} views.',
                    related_id=poem.poem_id,
                    dedup_key=dedup,
                )
    for threshold in POPULAR_LIKE_MILESTONES:
        if poem.like_count >= threshold:
            dedup = f"milestone_like_{poem.poem_id}_{threshold}"
            if not Notification.objects.filter(notification_id=dedup).exists():
                send_author_notification(
                    author_id=poem.author_id,
                    notif_type=NotificationType.POPULAR_MILESTONE,
                    message=f'Popular poem: "{truncate_string(poem.title, 70)}" reached {threshold:,} likes.',
                    related_id=poem.poem_id,
                    dedup_key=dedup,
                )


def record_poem_revision(poem: Poem, editor_id: str, change_summary: str = "") -> PoemRevision:
    last = (
        PoemRevision.objects.filter(poem_id_raw=poem.poem_id)
        .order_by("-version_number")
        .values_list("version_number", flat=True)
        .first()
        or 0
    )
    return PoemRevision.objects.create(
        revision_id=f"rev_{poem.poem_id}_{last + 1}_{uuid.uuid4().hex[:5]}"[:128],
        poem=poem,
        poem_id_raw=poem.poem_id,
        version_number=last + 1,
        editor_id=str(editor_id),
        title=poem.title,
        subtitle=poem.subtitle,
        content=poem.content,
        excerpt=poem.excerpt,
        intro=poem.intro,
        category=poem.category,
        status=poem.status,
        change_summary=truncate_string(change_summary or "Saved poem revision", 240),
        created_at=timezone.now(),
    )


# ---------------------------------------------------------------------------
# Author Overview & Analytics Engine (strictly scoped to author_id)
# ---------------------------------------------------------------------------

def build_author_overview(
    author_id: str,
    start_dt: datetime | None = None,
    end_dt: datetime | None = None,
) -> dict:
    """Compute real KPIs for the Author Command Center Overview."""
    poems_all = Poem.objects.filter(author_id=author_id, is_deleted=False)
    poem_ids = list(poems_all.values_list("poem_id", flat=True))
    published_poems = poems_all.filter(status=PoemStatus.PUBLISHED)
    draft_poems = poems_all.filter(status=PoemStatus.DRAFT)
    collections = Collection.objects.filter(author_id=author_id)

    # Views & visitors (combine new granular PoemView events with legacy counts clearly)
    pv_qs = _apply_dt_range(PoemView.objects.filter(author_id=author_id), "viewed_at", start_dt, end_dt)
    rs_qs = _apply_dt_range(ReadingSession.objects.filter(author_id=author_id), "started_at", start_dt, end_dt)
    likes_qs = _apply_dt_range(Like.objects.filter(poem_id__in=poem_ids), "created_at", start_dt, end_dt)
    comments_qs = _apply_dt_range(
        Comment.objects.filter(poem_id__in=poem_ids, is_deleted=False), "created_at", start_dt, end_dt
    )
    bookmarks_qs = _apply_dt_range(Bookmark.objects.filter(poem_id__in=poem_ids), "created_at", start_dt, end_dt)
    follows_qs = _apply_dt_range(Follow.objects.filter(author_id=author_id), "created_at", start_dt, end_dt)
    shares_qs = _apply_dt_range(PoemShare.objects.filter(author_id=author_id), "created_at", start_dt, end_dt)

    legacy_views_total = poems_all.aggregate(s=Sum("view_count"))["s"] or 0
    legacy_likes_total = poems_all.aggregate(s=Sum("like_count"))["s"] or 0
    legacy_bookmarks_total = poems_all.aggregate(s=Sum("bookmark_count"))["s"] or 0
    legacy_shares_total = poems_all.aggregate(s=Sum("share_count"))["s"] or 0

    tracked_views = pv_qs.count()
    unique_visitors = pv_qs.values("visitor_id").distinct().count()
    returning_readers = pv_qs.filter(is_returning_visitor=True).values("visitor_id").distinct().count()
    new_readers = max(0, unique_visitors - returning_readers)

    # Fallback to legacy AnalyticsPoemView when no post-rollout PoemView events exist in range
    has_granular_events = tracked_views > 0
    if not has_granular_events:
        apv_qs = AnalyticsPoemView.objects.filter(poem_id__in=poem_ids)
        apv_qs = _apply_dt_range(apv_qs, "last_viewed_at", start_dt, end_dt)
        unique_visitors = apv_qs.values("visitor_id").distinct().count()
        returning_readers = apv_qs.filter(is_returning_visitor=True).values("visitor_id").distinct().count()
        new_readers = max(0, unique_visitors - returning_readers)
        tracked_read_time = apv_qs.aggregate(s=Sum("read_seconds"))["s"] or 0
        avg_read_seconds = int(round(tracked_read_time / max(1, apv_qs.count()))) if apv_qs.exists() else 0
    else:
        tracked_read_time = rs_qs.aggregate(s=Sum("duration_seconds"))["s"] or 0
        sess_count = rs_qs.count()
        avg_read_seconds = int(round(tracked_read_time / max(1, sess_count))) if sess_count else 0

    total_views = legacy_views_total if (start_dt is None and end_dt is None) else (tracked_views or legacy_views_total)
    total_likes = likes_qs.count() if (start_dt or end_dt) else max(likes_qs.count(), legacy_likes_total)
    total_comments = comments_qs.count()
    total_bookmarks = bookmarks_qs.count() if (start_dt or end_dt) else max(bookmarks_qs.count(), legacy_bookmarks_total)
    total_followers = Follow.objects.filter(author_id=author_id).count()
    new_followers_range = follows_qs.count()
    total_shares = shares_qs.count() if (start_dt or end_dt) else max(shares_qs.count(), legacy_shares_total)

    engagement_actions = total_likes + total_comments + total_bookmarks + total_shares
    denominator = tracked_views if (start_dt or end_dt) and tracked_views > 0 else max(total_views, 0)
    engagement_rate = round((engagement_actions / denominator) * 100, 1) if denominator > 0 else 0.0

    # Popular & recent poems
    popular_poems = list(published_poems.order_by("-view_count", "-like_count")[:6])
    recent_poems = list(published_poems.order_by("-published_at", "-created_at")[:6])

    # Latest interactions
    interactions = list(build_reader_interactions(author_id=author_id, limit=12))

    # Pending moderation items
    pending_reports = ModerationRequest.objects.filter(
        author_id=author_id,
        status__in=[ModerationRequestStatus.PENDING, ModerationRequestStatus.UNDER_REVIEW],
    ).count()
    hidden_comments = Comment.objects.filter(
        poem_id__in=poem_ids, status=CommentStatus.HIDDEN, is_deleted=False
    ).count()
    recent_notifications = list(
        Notification.objects.filter(recipient_id=author_id).order_by("-created_at")[:8]
    )
    unread_notifications = Notification.objects.filter(recipient_id=author_id, is_read=False).count()

    return {
        "total_published": published_poems.count(),
        "total_drafts": draft_poems.count(),
        "total_views": total_views,
        "tracked_views": tracked_views,
        "unique_visitors": unique_visitors,
        "total_likes": total_likes,
        "total_comments": total_comments,
        "total_bookmarks": total_bookmarks,
        "total_followers": total_followers,
        "new_followers_range": new_followers_range,
        "total_collections": collections.count(),
        "total_shares": total_shares,
        "avg_read_seconds": avg_read_seconds,
        "total_read_seconds": tracked_read_time,
        "returning_readers": returning_readers,
        "new_readers": new_readers,
        "engagement_rate": engagement_rate,
        "popular_poems": popular_poems,
        "recent_poems": recent_poems,
        "latest_interactions": interactions,
        "pending_reports": pending_reports,
        "hidden_comments": hidden_comments,
        "recent_notifications": recent_notifications,
        "unread_notifications": unread_notifications,
        "has_granular_events": has_granular_events,
    }


def build_individual_poem_analytics(
    poem: Poem,
    start_dt: datetime | None = None,
    end_dt: datetime | None = None,
) -> dict:
    """Detailed single-poem intelligence report using exclusively real DB rows."""
    pv_qs = _apply_dt_range(PoemView.objects.filter(poem_id=poem.poem_id), "viewed_at", start_dt, end_dt)
    rs_qs = _apply_dt_range(ReadingSession.objects.filter(poem_id=poem.poem_id), "started_at", start_dt, end_dt)
    rp_qs = ReadingProgress.objects.filter(poem_id=poem.poem_id)
    likes_qs = _apply_dt_range(Like.objects.filter(poem_id=poem.poem_id), "created_at", start_dt, end_dt)
    comments_qs = _apply_dt_range(
        Comment.objects.filter(poem_id=poem.poem_id, is_deleted=False).prefetch_related("replies"),
        "created_at",
        start_dt,
        end_dt,
    )
    bookmarks_qs = _apply_dt_range(Bookmark.objects.filter(poem_id=poem.poem_id), "created_at", start_dt, end_dt)
    shares_qs = _apply_dt_range(PoemShare.objects.filter(poem_id=poem.poem_id), "created_at", start_dt, end_dt)

    # A. Views & visitors
    total_events = pv_qs.count()
    unique_visitors = pv_qs.values("visitor_id").distinct().count()
    repeat_visits = pv_qs.filter(is_revisit=True).count()
    returning_visitors = pv_qs.filter(is_returning_visitor=True).values("visitor_id").distinct().count()
    first_time_visitors = max(0, unique_visitors - returning_visitors)
    avg_visits_per_reader = round(total_events / unique_visitors, 2) if unique_visitors > 0 else 0.0

    # Legacy fallback when no granular events exist yet for historical poem
    has_granular = total_events > 0
    legacy_apv = AnalyticsPoemView.objects.filter(poem_id=poem.poem_id)
    if not has_granular and legacy_apv.exists():
        unique_visitors = legacy_apv.values("visitor_id").distinct().count()
        repeat_visits = legacy_apv.aggregate(s=Sum("return_visits"))["s"] or 0
        returning_visitors = legacy_apv.filter(is_returning_visitor=True).values("visitor_id").distinct().count()
        first_time_visitors = max(0, unique_visitors - returning_visitors)

    # Daily / weekly / monthly views series from recorded PoemView events
    daily_counter: Counter[str] = Counter()
    weekly_counter: Counter[str] = Counter()
    monthly_counter: Counter[str] = Counter()
    referral_counter: Counter[str] = Counter()
    device_counter: Counter[str] = Counter()

    for row in pv_qs.values("day_key", "viewed_at", "referral_source", "device_category"):
        daily_counter[row["day_key"]] += 1
        iso_year, iso_week, _ = row["viewed_at"].isocalendar()
        weekly_counter[f"{iso_year}-W{iso_week:02d}"] += 1
        monthly_counter[row["day_key"][:7]] += 1
        referral_counter[row["referral_source"] or "direct"] += 1
        device_counter[row["device_category"] or "unknown"] += 1

    # B. Reading behavior
    durations = list(rs_qs.values_list("duration_seconds", flat=True))
    total_read_seconds = sum(durations)
    avg_duration = int(round(total_read_seconds / len(durations))) if durations else 0
    median_duration = int(round(statistics.median(durations))) if durations else 0
    completed_readers = rs_qs.filter(completed_reading=True).count()
    early_exits = rs_qs.filter(left_early=True).count()
    return_sessions = rs_qs.filter(is_revisit=True).count()

    if not durations and legacy_apv.exists():
        total_read_seconds = legacy_apv.aggregate(s=Sum("read_seconds"))["s"] or 0
        avg_duration = int(round(total_read_seconds / max(1, legacy_apv.count())))

    milestones = {
        "m25": rp_qs.filter(milestone_25_at__isnull=False).count(),
        "m50": rp_qs.filter(milestone_50_at__isnull=False).count(),
        "m75": rp_qs.filter(milestone_75_at__isnull=False).count(),
        "m100": rp_qs.filter(milestone_100_at__isnull=False).count(),
    }

    # Reading engagement trend by day
    read_by_day: dict[str, int] = defaultdict(int)
    for r in rs_qs.values("day_key", "duration_seconds"):
        read_by_day[r["day_key"]] += int(r["duration_seconds"] or 0)

    # C. Likes (with strictly public reader identity)
    like_rows = list(likes_qs.order_by("-created_at")[:200])
    like_reader_map = _public_reader_map([l.reader_id for l in like_rows])
    likes_list = [
        {
            "reader_id": l.reader_id,
            "reader": like_reader_map.get(l.reader_id, {"display_name": "Reader", "username": "", "profile_image": "", "profile_url": "", "is_public": True}),
            "created_at": l.created_at,
        }
        for l in like_rows
    ]
    likes_trend: Counter[str] = Counter()
    for l in likes_qs.values("created_at"):
        likes_trend[l["created_at"].strftime("%Y-%m-%d")] += 1

    # D. Comments (with public profile + replies + trend)
    comment_rows = list(comments_qs.order_by("-created_at")[:200])
    comment_reader_map = _public_reader_map([c.reader_id for c in comment_rows])
    unique_commenters = len({c.reader_id for c in comment_rows})
    comments_list = [
        {
            "comment": c,
            "reader": comment_reader_map.get(c.reader_id, {"display_name": c.reader_name, "username": "", "profile_image": "", "profile_url": "", "is_public": True}),
            "replies": [rep for rep in c.replies.all() if not rep.is_deleted],
        }
        for c in comment_rows
    ]
    comments_trend: Counter[str] = Counter()
    for c in comments_qs.values("created_at"):
        comments_trend[c["created_at"].strftime("%Y-%m-%d")] += 1

    # E. Bookmarks (only show identities for readers with `is_public=True`)
    bookmark_rows = list(bookmarks_qs.order_by("-created_at")[:200])
    bookmark_reader_map = _public_reader_map([b.reader_id for b in bookmark_rows])
    bookmarks_list = [
        {
            "reader_id": b.reader_id,
            "reader": bookmark_reader_map.get(b.reader_id, {"display_name": "Private Reader", "username": "", "profile_image": "", "profile_url": "", "is_public": False}),
            "created_at": b.created_at,
        }
        for b in bookmark_rows
    ]
    bookmarks_trend: Counter[str] = Counter()
    for b in bookmarks_qs.values("created_at"):
        bookmarks_trend[b["created_at"].strftime("%Y-%m-%d")] += 1

    # F. Sharing & referrals
    share_counts_by_type = dict(shares_qs.values_list("share_type").annotate(c=Count("share_id")))
    total_shares_tracked = shares_qs.count()
    copy_link_count = share_counts_by_type.get("copy_link", 0)

    # Combine timeline keys cleanly for charts
    all_days = sorted(set(daily_counter) | set(read_by_day) | set(likes_trend) | set(comments_trend) | set(bookmarks_trend))

    return {
        "poem": poem,
        "has_granular": has_granular,
        "views": {
            "lifetime_total": poem.view_count,
            "tracked_total": total_events,
            "unique_visitors": unique_visitors,
            "repeat_visits": repeat_visits,
            "first_time_visitors": first_time_visitors,
            "returning_visitors": returning_visitors,
            "avg_visits_per_reader": avg_visits_per_reader,
            "daily_series": [{"label": d, "value": daily_counter[d]} for d in sorted(daily_counter)],
            "weekly_series": [{"label": w, "value": weekly_counter[w]} for w in sorted(weekly_counter)],
            "monthly_series": [{"label": m, "value": monthly_counter[m]} for m in sorted(monthly_counter)],
        },
        "reading": {
            "total_seconds": total_read_seconds,
            "avg_seconds": avg_duration,
            "median_seconds": median_duration,
            "session_count": len(durations),
            "completed_readers": completed_readers,
            "early_exits": early_exits,
            "return_sessions": return_sessions,
            "milestones": milestones,
            "engagement_series": [{"label": d, "value": read_by_day[d]} for d in sorted(read_by_day)],
        },
        "likes": {
            "lifetime_total": poem.like_count,
            "current_unique": Like.objects.filter(poem_id=poem.poem_id).values("reader_id").distinct().count(),
            "range_count": likes_qs.count(),
            "recent": likes_list,
            "trend": [{"label": d, "value": likes_trend[d]} for d in sorted(likes_trend)],
        },
        "comments": {
            "total": len(comment_rows),
            "unique_commenters": unique_commenters,
            "items": comments_list,
            "trend": [{"label": d, "value": comments_trend[d]} for d in sorted(comments_trend)],
        },
        "bookmarks": {
            "lifetime_total": poem.bookmark_count,
            "current_unique": Bookmark.objects.filter(poem_id=poem.poem_id).values("reader_id").distinct().count(),
            "recent": bookmarks_list,
            "trend": [{"label": d, "value": bookmarks_trend[d]} for d in sorted(bookmarks_trend)],
        },
        "sharing": {
            "lifetime_total": poem.share_count,
            "tracked_total": total_shares_tracked,
            "copy_link_count": copy_link_count,
            "by_type": share_counts_by_type,
            "referrals": referral_counter.most_common(10),
            "devices": dict(device_counter),
        },
        "chart_labels": all_days,
        "chart_views": [daily_counter[d] for d in all_days],
        "chart_likes": [likes_trend[d] for d in all_days],
        "chart_comments": [comments_trend[d] for d in all_days],
        "chart_bookmarks": [bookmarks_trend[d] for d in all_days],
        "chart_read_seconds": [read_by_day[d] for d in all_days],
    }


def build_reader_interactions(
    *,
    author_id: str,
    poem_id: str = "",
    reader_q: str = "",
    interaction_type: str = "",
    start_dt: datetime | None = None,
    end_dt: datetime | None = None,
    limit: int = 150,
) -> list[dict]:
    """Unified PII-free Reader Interaction Centre timeline."""
    poems_map = {
        p.poem_id: p
        for p in Poem.objects.filter(author_id=author_id, is_deleted=False).only("poem_id", "title", "slug")
    }
    poem_ids = [poem_id] if (poem_id and poem_id in poems_map) else list(poems_map.keys())
    items: list[dict] = []

    if interaction_type in ("", "like"):
        qs = _apply_dt_range(Like.objects.filter(poem_id__in=poem_ids), "created_at", start_dt, end_dt).order_by("-created_at")[:limit]
        for row in qs:
            items.append({"type": "like", "label": "Liked", "reader_id": row.reader_id, "poem_id": row.poem_id, "created_at": row.created_at, "excerpt": ""})

    if interaction_type in ("", "comment"):
        qs = _apply_dt_range(Comment.objects.filter(poem_id__in=poem_ids, is_deleted=False), "created_at", start_dt, end_dt).order_by("-created_at")[:limit]
        for row in qs:
            items.append({"type": "comment", "label": "Commented", "reader_id": row.reader_id, "poem_id": row.poem_id, "created_at": row.created_at, "excerpt": truncate_string(row.content, 120)})

    if interaction_type in ("", "bookmark"):
        qs = _apply_dt_range(Bookmark.objects.filter(poem_id__in=poem_ids), "created_at", start_dt, end_dt).order_by("-created_at")[:limit]
        for row in qs:
            items.append({"type": "bookmark", "label": "Bookmarked", "reader_id": row.reader_id, "poem_id": row.poem_id, "created_at": row.created_at, "excerpt": ""})

    if interaction_type in ("", "follow") and not poem_id:
        qs = _apply_dt_range(Follow.objects.filter(author_id=author_id), "created_at", start_dt, end_dt).order_by("-created_at")[:limit]
        for row in qs:
            items.append({"type": "follow", "label": "Followed", "reader_id": row.reader_id, "poem_id": "", "created_at": row.created_at, "excerpt": ""})

    if interaction_type in ("", "visit"):
        qs = _apply_dt_range(
            PoemView.objects.filter(poem_id__in=poem_ids).exclude(reader_id=""),
            "viewed_at",
            start_dt,
            end_dt,
        ).order_by("-viewed_at")[:limit]
        for row in qs:
            items.append({"type": "visit", "label": "Revisited" if row.is_revisit else "Visited", "reader_id": row.reader_id, "poem_id": row.poem_id, "created_at": row.viewed_at, "excerpt": ""})

    reader_map = _public_reader_map({it["reader_id"] for it in items})
    result = []
    q_low = reader_q.strip().lower()
    for it in items:
        reader = reader_map.get(
            it["reader_id"],
            {"uid": it["reader_id"], "display_name": "Reader", "username": "", "profile_image": "", "is_public": False, "profile_url": ""},
        )
        # Hide identity on bookmarks if reader disabled public profile
        if it["type"] == "bookmark" and not reader.get("is_public"):
            reader = {"uid": "", "display_name": "Private Reader", "username": "", "profile_image": "", "is_public": False, "profile_url": ""}
        if q_low and q_low not in reader["display_name"].lower() and q_low not in reader.get("username", "").lower():
            continue
        poem = poems_map.get(it["poem_id"])
        result.append({
            **it,
            "reader": reader,
            "poem_title": poem.title if poem else "Author Profile",
            "poem_slug": poem.slug if poem else "",
        })

    result.sort(key=lambda x: x["created_at"], reverse=True)
    return result[:limit]


def build_reader_directory(author_id: str, search: str = "", sort: str = "interactions") -> list[dict]:
    """Aggregate public reader relationships & repeat engagement scores for Reader Management."""
    poem_ids = list(Poem.objects.filter(author_id=author_id, is_deleted=False).values_list("poem_id", flat=True))
    stats: dict[str, dict] = defaultdict(lambda: {"likes": 0, "comments": 0, "bookmarks": 0, "visits": 0, "follows": False, "last_seen": None})

    for rid, c in Like.objects.filter(poem_id__in=poem_ids).values("reader_id").annotate(c=Count("like_id")).values_list("reader_id", "c"):
        stats[rid]["likes"] += c
    for rid, c, last in Comment.objects.filter(poem_id__in=poem_ids, is_deleted=False).values("reader_id").annotate(c=Count("comment_id"), last=Max("created_at")).values_list("reader_id", "c", "last"):
        stats[rid]["comments"] += c
        if last and (stats[rid]["last_seen"] is None or last > stats[rid]["last_seen"]):
            stats[rid]["last_seen"] = last
    for rid, c in Bookmark.objects.filter(poem_id__in=poem_ids).values("reader_id").annotate(c=Count("bookmark_id")).values_list("reader_id", "c"):
        stats[rid]["bookmarks"] += c
    for rid, c, last in PoemView.objects.filter(poem_id__in=poem_ids).exclude(reader_id="").values("reader_id").annotate(c=Count("event_id"), last=Max("viewed_at")).values_list("reader_id", "c", "last"):
        stats[rid]["visits"] += c
        if last and (stats[rid]["last_seen"] is None or last > stats[rid]["last_seen"]):
            stats[rid]["last_seen"] = last
    for rid in Follow.objects.filter(author_id=author_id).values_list("reader_id", flat=True):
        stats[rid]["follows"] = True

    reader_map = _public_reader_map(list(stats.keys()))
    active_restrictions = {
        r.reader_id: r
        for r in AuthorReaderRestriction.objects.filter(author_id=author_id, status=RestrictionStatus.ACTIVE)
    }

    rows = []
    q_low = search.strip().lower()
    for rid, s in stats.items():
        if rid == author_id:
            continue
        info = reader_map.get(rid)
        if not info:
            continue
        if q_low and q_low not in info["display_name"].lower() and q_low not in info.get("username", "").lower():
            continue
        total_interactions = s["likes"] + s["comments"] + s["bookmarks"] + (1 if s["follows"] else 0)
        rows.append({
            **info,
            **s,
            "total_interactions": total_interactions,
            "restriction": active_restrictions.get(rid),
        })

    sort_key_map = {
        "interactions": lambda r: r["total_interactions"],
        "comments": lambda r: r["comments"],
        "likes": lambda r: r["likes"],
        "recent": lambda r: r["last_seen"].timestamp() if r["last_seen"] else 0,
        "name": lambda r: r["display_name"].lower(),
    }
    rows.sort(key=sort_key_map.get(sort, sort_key_map["interactions"]), reverse=(sort != "name"))
    return rows


def build_advanced_analytics_report(
    author_id: str,
    start_dt: datetime | None = None,
    end_dt: datetime | None = None,
) -> dict:
    """Comprehensive 12-section author analytics intelligence payload."""
    poems = list(Poem.objects.filter(author_id=author_id, is_deleted=False).order_by("-view_count", "-like_count"))
    poem_ids = [p.poem_id for p in poems]
    collections = list(Collection.objects.filter(author_id=author_id))

    pv_qs = _apply_dt_range(PoemView.objects.filter(author_id=author_id), "viewed_at", start_dt, end_dt)
    rs_qs = _apply_dt_range(ReadingSession.objects.filter(author_id=author_id), "started_at", start_dt, end_dt)
    likes_qs = _apply_dt_range(Like.objects.filter(poem_id__in=poem_ids), "created_at", start_dt, end_dt)
    comments_qs = _apply_dt_range(Comment.objects.filter(poem_id__in=poem_ids, is_deleted=False), "created_at", start_dt, end_dt)
    bookmarks_qs = _apply_dt_range(Bookmark.objects.filter(poem_id__in=poem_ids), "created_at", start_dt, end_dt)
    follows_qs = _apply_dt_range(Follow.objects.filter(author_id=author_id), "created_at", start_dt, end_dt)
    shares_qs = _apply_dt_range(PoemShare.objects.filter(author_id=author_id), "created_at", start_dt, end_dt)

    views_by_day: Counter[str] = Counter(pv_qs.values_list("day_key", flat=True))
    likes_by_day: Counter[str] = Counter(d.strftime("%Y-%m-%d") for d in likes_qs.values_list("created_at", flat=True))
    comments_by_day: Counter[str] = Counter(d.strftime("%Y-%m-%d") for d in comments_qs.values_list("created_at", flat=True))
    bookmarks_by_day: Counter[str] = Counter(d.strftime("%Y-%m-%d") for d in bookmarks_qs.values_list("created_at", flat=True))
    follows_by_day: Counter[str] = Counter(d.strftime("%Y-%m-%d") for d in follows_qs.values_list("created_at", flat=True))
    shares_by_day: Counter[str] = Counter(shares_qs.values_list("day_key", flat=True))
    read_by_day: dict[str, int] = defaultdict(int)
    hour_counter: Counter[int] = Counter()
    device_counter: Counter[str] = Counter()
    for day_k, dur, started, dev in rs_qs.values_list("day_key", "duration_seconds", "started_at", "device_category"):
        read_by_day[day_k] += int(dur or 0)
        hour_counter[started.hour] += 1
        device_counter[dev or DeviceCategory.UNKNOWN] += 1

    # Content growth by month
    growth_by_month: Counter[str] = Counter(
        (p.published_at or p.created_at).strftime("%Y-%m") for p in poems if p.status == PoemStatus.PUBLISHED
    )

    # Collection performance
    poem_map = {p.poem_id: p for p in poems}
    collection_rows = []
    for col in collections:
        member_poems = [poem_map[pid] for pid in (col.poem_ids or []) if pid in poem_map]
        collection_rows.append({
            "collection": col,
            "poem_count": len(member_poems),
            "views": sum(mp.view_count for mp in member_poems),
            "likes": sum(mp.like_count for mp in member_poems),
            "bookmarks": sum(mp.bookmark_count for mp in member_poems),
            "shares": sum(mp.share_count for mp in member_poems),
        })

    # Returning vs new
    total_visitors = pv_qs.values("visitor_id").distinct().count()
    returning_visitors = pv_qs.filter(is_returning_visitor=True).values("visitor_id").distinct().count()
    new_visitors = max(0, total_visitors - returning_visitors)
    returning_pct = round((returning_visitors / total_visitors) * 100, 1) if total_visitors else 0.0

    # Most revisited poems
    revisit_counts = dict(
        pv_qs.filter(is_revisit=True).values_list("poem_id").annotate(c=Count("event_id"))
    )
    revisited_poems = sorted(
        [{"poem": poem_map[pid], "revisits": cnt} for pid, cnt in revisit_counts.items() if pid in poem_map],
        key=lambda x: x["revisits"],
        reverse=True,
    )[:10]

    # Most active reading hours
    peak_hours = sorted(hour_counter.items(), key=lambda x: x[1], reverse=True)[:5]

    all_days = sorted(
        set(views_by_day) | set(likes_by_day) | set(comments_by_day) | set(bookmarks_by_day) | set(follows_by_day) | set(read_by_day)
    )

    return {
        "poems_performance": poems,
        "collection_performance": collection_rows,
        "labels": all_days,
        "series": {
            "views": [views_by_day[d] for d in all_days],
            "likes": [likes_by_day[d] for d in all_days],
            "comments": [comments_by_day[d] for d in all_days],
            "bookmarks": [bookmarks_by_day[d] for d in all_days],
            "follows": [follows_by_day[d] for d in all_days],
            "shares": [shares_by_day[d] for d in all_days],
            "read_seconds": [read_by_day[d] for d in all_days],
        },
        "growth": {
            "labels": sorted(growth_by_month),
            "values": [growth_by_month[m] for m in sorted(growth_by_month)],
        },
        "visitors": {
            "total_unique": total_visitors,
            "returning": returning_visitors,
            "new": new_visitors,
            "returning_pct": returning_pct,
            "total_visits": pv_qs.count(),
            "repeat_visits": pv_qs.filter(is_revisit=True).count(),
            "devices": dict(device_counter),
            "peak_hours": [{"hour": f"{h:02d}:00", "count": c} for h, c in peak_hours],
            "revisited_poems": revisited_poems,
        },
        "totals": {
            "views": pv_qs.count(),
            "likes": likes_qs.count(),
            "comments": comments_qs.count(),
            "bookmarks": bookmarks_qs.count(),
            "follows": follows_qs.count(),
            "shares": shares_qs.count(),
            "read_seconds": sum(read_by_day.values()),
            "completed_sessions": rs_qs.filter(completed_reading=True).count(),
            "total_sessions": rs_qs.count(),
        },
    }


# ---------------------------------------------------------------------------
# Reader Restriction & Admin-Authorized Account Control
# ---------------------------------------------------------------------------

def apply_reader_restriction(
    *,
    author: AuthorProfile,
    actor,
    reader_id: str,
    restriction_type: str,
    reason: str,
    duration_days: int | None = None,
) -> tuple[AuthorReaderRestriction | None, str]:
    """Enforce strict permission, anti-abuse, and audit rules on reader restrictions."""
    clean_reason = truncate_string(reason, 800)
    if len(clean_reason) < 5:
        return None, "Please provide a clear reason (at least 5 characters)."

    target = User.objects.filter(uid=reader_id).first()
    if not target:
        return None, "Reader account not found."

    if target.uid == author.uid or target.uid == str(getattr(actor, "pk", "")):
        return None, "You cannot restrict your own account."
    if target.role in ("author", "admin") or target.is_superuser or is_platform_admin(target):
        return None, "Authors cannot restrict or suspend other authors or administrators."

    perms = get_author_permissions(author)
    admin_override = is_platform_admin(actor)

    if restriction_type in {RestrictionType.BLOCK_COMMENTS, RestrictionType.RESTRICT_ALL}:
        if not admin_override and not perms.can_restrict_readers:
            return None, "Reader restriction permission is not enabled for your account."
    elif restriction_type == RestrictionType.TEMP_SUSPEND:
        if not admin_override and not perms.can_suspend_readers:
            return None, "Temporary suspension permission requires explicit administrator authorization."
    elif restriction_type == RestrictionType.DEACTIVATE:
        if not admin_override and not perms.can_deactivate_readers:
            return None, "Account deactivation permission requires explicit administrator authorization."
    else:
        return None, "Invalid restriction type."

    # Anti-abuse guard: limit repeated identical actions against same reader in 24h
    if not admin_override:
        recent_count = AuthorReaderRestriction.objects.filter(
            author_id=author.uid,
            reader_id=target.uid,
            created_at__gte=timezone.now() - timedelta(hours=24),
        ).count()
        if recent_count >= 5:
            return None, "Rate limit reached for actions against this reader. Escalate to administrators."

    now = timezone.now()
    expires_at = None
    if restriction_type == RestrictionType.TEMP_SUSPEND:
        days = max(1, min(int(duration_days or 7), perms.max_suspension_days if not admin_override else 365))
        expires_at = now + timedelta(days=days)

    with transaction.atomic():
        restr = AuthorReaderRestriction.objects.create(
            restriction_id=f"rst_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:6]}",
            author_id=author.uid,
            reader_id=target.uid,
            restriction_type=restriction_type,
            reason=clean_reason,
            status=RestrictionStatus.ACTIVE,
            expires_at=expires_at,
            created_by_id=str(getattr(actor, "pk", author.uid)),
            created_at=now,
            updated_at=now,
        )

        # Apply account-level status only for explicitly authorized suspension/deactivation
        if restriction_type == RestrictionType.TEMP_SUSPEND:
            target.account_status = AccountStatus.SUSPENDED
            target.updated_at = now
            target.save(update_fields=["account_status", "updated_at"])
        elif restriction_type == RestrictionType.DEACTIVATE:
            target.account_status = AccountStatus.SUSPENDED
            target.is_active = False
            target.updated_at = now
            target.save(update_fields=["account_status", "is_active", "updated_at"])

        # Notify affected reader transparently (with appeal mention)
        Notification.objects.create(
            notification_id=f"restr_notif_{restr.restriction_id}",
            recipient_id=target.uid,
            type=NotificationType.ACCOUNT_RESTRICTION,
            message=truncate_string(
                f"Account moderation notice ({restr.get_restriction_type_display()}): {clean_reason}. You may submit an appeal for review.",
                320,
            ),
            related_id=restr.restriction_id,
            is_read=False,
            created_at=now,
        )

        log_moderation_action(
            actor=actor,
            action=f"reader_{restriction_type}",
            target_type="user",
            target_id=target.uid,
            target_reader_id=target.uid,
            reason=clean_reason,
            metadata={"expires_at": expires_at.isoformat() if expires_at else None, "author_id": author.uid},
        )
        log_author_audit(
            author_id=author.uid,
            actor=actor,
            action=f"reader_{restriction_type}",
            resource_type="reader",
            resource_id=target.uid,
            details={"reason": clean_reason, "restriction_id": restr.restriction_id},
        )

    return restr, "Restriction applied and logged."


def reinstate_reader_restriction(
    *,
    author: AuthorProfile,
    actor,
    restriction_id: str,
    reason: str = "Reinstated by author",
) -> tuple[bool, str]:
    restr = AuthorReaderRestriction.objects.filter(restriction_id=restriction_id, author_id=author.uid).first()
    if not restr:
        return False, "Restriction record not found."
    admin_override = is_platform_admin(actor)
    perms = get_author_permissions(author)
    if restr.restriction_type in {RestrictionType.TEMP_SUSPEND, RestrictionType.DEACTIVATE}:
        if not admin_override and not perms.can_reinstate_readers:
            return False, "Reinstate permission requires explicit administrator authorization."

    now = timezone.now()
    with transaction.atomic():
        restr.status = RestrictionStatus.LIFTED
        restr.lifted_by_id = str(getattr(actor, "pk", author.uid))
        restr.lifted_at = now
        restr.updated_at = now
        restr.save(update_fields=["status", "lifted_by_id", "lifted_at", "updated_at"])

        if restr.restriction_type in {RestrictionType.TEMP_SUSPEND, RestrictionType.DEACTIVATE}:
            other_active = AuthorReaderRestriction.objects.filter(
                reader_id=restr.reader_id,
                restriction_type__in=[RestrictionType.TEMP_SUSPEND, RestrictionType.DEACTIVATE],
                status=RestrictionStatus.ACTIVE,
            ).exists()
            if not other_active:
                User.objects.filter(uid=restr.reader_id).update(
                    account_status=AccountStatus.ACTIVE, is_active=True, updated_at=now
                )

        Notification.objects.create(
            notification_id=f"reinstate_{restr.restriction_id}_{int(time.time() * 1000)}",
            recipient_id=restr.reader_id,
            type=NotificationType.ACCOUNT_RESTRICTION,
            message=truncate_string(f"Your restriction has been lifted: {reason}", 320),
            related_id=restr.restriction_id,
            created_at=now,
        )
        log_moderation_action(
            actor=actor,
            action="reader_reinstate",
            target_type="user",
            target_id=restr.reader_id,
            target_reader_id=restr.reader_id,
            reason=reason,
            metadata={"restriction_id": restr.restriction_id},
        )
        log_author_audit(
            author_id=author.uid,
            actor=actor,
            action="reader_reinstate",
            resource_type="reader",
            resource_id=restr.reader_id,
            details={"reason": reason, "restriction_id": restr.restriction_id},
        )
    return True, "Reader restriction lifted."


# ---------------------------------------------------------------------------
# CSV & PDF Analytics Exports (formula-injection safe, zero PII)
# ---------------------------------------------------------------------------

def generate_author_csv(author_id: str, report: dict) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "poem_id", "title", "category", "status", "published_at",
        "views", "likes", "bookmarks", "shares",
    ])
    for p in report["poems_performance"]:
        writer.writerow([
            _safe_csv_cell(p.poem_id),
            _safe_csv_cell(p.title),
            _safe_csv_cell(p.category),
            _safe_csv_cell(p.status),
            _safe_csv_cell((p.published_at or p.created_at).strftime("%Y-%m-%d") if (p.published_at or p.created_at) else ""),
            p.view_count,
            p.like_count,
            p.bookmark_count,
            p.share_count,
        ])
    writer.writerow([])
    writer.writerow(["date", "views", "likes", "comments", "bookmarks", "follows", "shares", "read_seconds"])
    labels = report["labels"]
    series = report["series"]
    for idx, label in enumerate(labels):
        writer.writerow([
            _safe_csv_cell(label),
            series["views"][idx],
            series["likes"][idx],
            series["comments"][idx],
            series["bookmarks"][idx],
            series["follows"][idx],
            series["shares"][idx],
            series["read_seconds"][idx],
        ])
    return buf.getvalue()


def _minimal_pdf_bytes(title: str, lines: list[str]) -> bytes:
    """Valid minimal single/multi-line pure-Python PDF 1.4 fallback."""
    def _esc(s: str) -> str:
        safe = s.encode("latin-1", "replace").decode("latin-1")
        return safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    content_parts = ["BT", "/F1 15 Tf", "50 760 Td", f"({_esc(title)}) Tj", "/F1 10 Tf", "0 -24 Td"]
    for line in lines[:48]:
        content_parts.append(f"({_esc(line[:96])}) Tj")
        content_parts.append("0 -14 Td")
    content_parts.append("ET")
    stream = "\n".join(content_parts).encode("latin-1")

    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        f"4 0 obj << /Length {len(stream)} >> stream\n".encode("ascii") + stream + b"\nendstream endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii"))
    return bytes(out)


def generate_author_pdf(author: AuthorProfile, report: dict, preset_label: str) -> bytes:
    """Export formatted PDF report using ReportLab when installed, else pure-Python PDF."""
    title = f"Magical Love — Author Analytics ({author.pen_name})"
    totals = report["totals"]
    summary_lines = [
        f"Range: {preset_label}",
        f"Generated: {timezone.now().strftime('%Y-%m-%d %H:%M UTC')}",
        f"Tracked Views: {totals['views']} | Unique Visitors: {report['visitors']['total_unique']} | Returning: {report['visitors']['returning_pct']}%",
        f"Likes: {totals['likes']} | Comments: {totals['comments']} | Bookmarks: {totals['bookmarks']} | Shares: {totals['shares']}",
        f"Followers gained: {totals['follows']} | Completed reading sessions: {totals['completed_sessions']}/{totals['total_sessions']}",
        "",
        "Poem Performance Summary:",
    ]
    for p in report["poems_performance"][:30]:
        summary_lines.append(
            f"- {p.title[:40]} [{p.status}] | Views: {p.view_count} | Likes: {p.like_count} | Bookmarks: {p.bookmark_count} | Shares: {p.share_count}"
        )

    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfgen import canvas

        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=letter)
        c.setFont("Helvetica-Bold", 16)
        c.drawString(50, 750, title)
        c.setFont("Helvetica", 10)
        y = 720
        for line in summary_lines:
            if y < 60:
                c.showPage()
                c.setFont("Helvetica", 10)
                y = 750
            c.drawString(50, y, line[:105])
            y -= 16
        c.save()
        return buf.getvalue()
    except ImportError:
        return _minimal_pdf_bytes(title, summary_lines)
