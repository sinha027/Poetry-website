"""Analytics services ported verbatim from `src/lib/analytics.ts` and `src/services/firestoreService.ts`."""
from __future__ import annotations

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from apps.core.utils import build_composite_id, clamp_read_delta, truncate_string
from apps.core.validators import DAY_KEY_PATTERN, ID_PATTERN, VISITOR_ID_PATTERN

from .models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor


def record_site_visit(
    visitor_id: str,
    day_key: str,
    is_new_session: bool,
    is_returning_visitor: bool,
    is_authenticated_reader: bool,
) -> bool:
    if not VISITOR_ID_PATTERN.match(visitor_id) or not DAY_KEY_PATTERN.match(day_key):
        return False
    now = timezone.now()
    with transaction.atomic():
        visitor, created = AnalyticsVisitor.objects.get_or_create(
            visitor_id=visitor_id,
            defaults={
                "visit_count": 1,
                "total_read_seconds": 0,
                "is_authenticated_reader": bool(is_authenticated_reader),
                "first_seen_at": now,
                "last_seen_at": now,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not created:
            AnalyticsVisitor.objects.filter(pk=visitor.pk).update(
                visit_count=F("visit_count") + (1 if is_new_session else 0),
                is_authenticated_reader=bool(is_authenticated_reader),
                last_seen_at=now,
                updated_at=now,
            )

        daily, daily_created = AnalyticsDaily.objects.get_or_create(
            day_key=day_key,
            defaults={
                "site_visits": 1,
                "poem_views": 0,
                "read_seconds": 0,
                "share_count": 0,
                "unique_sessions": 1 if is_new_session else 0,
                "returning_visits": 1 if (is_new_session and is_returning_visitor) else 0,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not daily_created:
            AnalyticsDaily.objects.filter(pk=daily.pk).update(
                site_visits=F("site_visits") + 1,
                unique_sessions=F("unique_sessions") + (1 if is_new_session else 0),
                returning_visits=F("returning_visits") + (1 if (is_new_session and is_returning_visitor) else 0),
                updated_at=now,
            )
    return True


def record_poem_view(
    visitor_id: str,
    poem_id: str,
    day_key: str,
    is_new_poem_view_this_session: bool,
    is_returning_visitor: bool,
    is_shared_arrival: bool,
    is_authenticated_reader: bool,
) -> bool:
    if (
        not VISITOR_ID_PATTERN.match(visitor_id)
        or not ID_PATTERN.match(poem_id)
        or not DAY_KEY_PATTERN.match(day_key)
    ):
        return False

    now = timezone.now()
    view_key = build_composite_id(visitor_id, poem_id)
    inc_view = 1 if is_new_poem_view_this_session else 0
    inc_return = 1 if (is_new_poem_view_this_session and is_returning_visitor) else 0

    with transaction.atomic():
        view_obj, created = AnalyticsPoemView.objects.get_or_create(
            view_key=view_key,
            defaults={
                "visitor_id": visitor_id,
                "poem_id": poem_id,
                "view_count": 1,
                "read_seconds": 0,
                "is_returning_visitor": bool(is_returning_visitor),
                "return_visits": 1 if is_returning_visitor else 0,
                "is_shared_arrival": bool(is_shared_arrival),
                "last_viewed_at": now,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not created:
            AnalyticsPoemView.objects.filter(pk=view_obj.pk).update(
                view_count=F("view_count") + inc_view,
                is_returning_visitor=bool(is_returning_visitor),
                return_visits=F("return_visits") + inc_return,
                is_shared_arrival=bool(is_shared_arrival),
                last_viewed_at=now,
                updated_at=now,
            )

        visitor, v_created = AnalyticsVisitor.objects.get_or_create(
            visitor_id=visitor_id,
            defaults={
                "visit_count": 1,
                "total_read_seconds": 0,
                "is_authenticated_reader": bool(is_authenticated_reader),
                "last_poem_id": truncate_string(poem_id, 128),
                "first_seen_at": now,
                "last_seen_at": now,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not v_created:
            AnalyticsVisitor.objects.filter(pk=visitor.pk).update(
                last_poem_id=truncate_string(poem_id, 128),
                is_authenticated_reader=bool(is_authenticated_reader),
                last_seen_at=now,
                updated_at=now,
            )

        if is_new_poem_view_this_session:
            daily, d_created = AnalyticsDaily.objects.get_or_create(
                day_key=day_key,
                defaults={
                    "site_visits": 0,
                    "poem_views": 1,
                    "read_seconds": 0,
                    "share_count": 0,
                    "unique_sessions": 0,
                    "returning_visits": 0,
                    "created_at": now,
                    "updated_at": now,
                },
            )
            if not d_created:
                AnalyticsDaily.objects.filter(pk=daily.pk).update(
                    poem_views=F("poem_views") + 1,
                    updated_at=now,
                )
    return True


def flush_read_time(
    visitor_id: str,
    poem_id: str,
    day_key: str,
    delta_seconds: float | int,
    is_authenticated_reader: bool,
) -> int | None:
    if (
        not VISITOR_ID_PATTERN.match(visitor_id)
        or not ID_PATTERN.match(poem_id)
        or not DAY_KEY_PATTERN.match(day_key)
    ):
        return None

    delta = clamp_read_delta(delta_seconds)
    now = timezone.now()
    view_key = build_composite_id(visitor_id, poem_id)

    with transaction.atomic():
        view_obj, created = AnalyticsPoemView.objects.get_or_create(
            view_key=view_key,
            defaults={
                "visitor_id": visitor_id,
                "poem_id": poem_id,
                "view_count": 1,
                "read_seconds": delta,
                "is_returning_visitor": False,
                "return_visits": 0,
                "is_shared_arrival": False,
                "last_viewed_at": now,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not created:
            AnalyticsPoemView.objects.filter(pk=view_obj.pk).update(
                read_seconds=F("read_seconds") + delta,
                last_viewed_at=now,
                updated_at=now,
            )

        visitor, v_created = AnalyticsVisitor.objects.get_or_create(
            visitor_id=visitor_id,
            defaults={
                "visit_count": 1,
                "total_read_seconds": delta,
                "is_authenticated_reader": bool(is_authenticated_reader),
                "last_poem_id": truncate_string(poem_id, 128),
                "first_seen_at": now,
                "last_seen_at": now,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not v_created:
            AnalyticsVisitor.objects.filter(pk=visitor.pk).update(
                total_read_seconds=F("total_read_seconds") + delta,
                last_poem_id=truncate_string(poem_id, 128),
                is_authenticated_reader=bool(is_authenticated_reader),
                last_seen_at=now,
                updated_at=now,
            )

        daily, d_created = AnalyticsDaily.objects.get_or_create(
            day_key=day_key,
            defaults={
                "site_visits": 0,
                "poem_views": 0,
                "read_seconds": delta,
                "share_count": 0,
                "unique_sessions": 0,
                "returning_visits": 0,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not d_created:
            AnalyticsDaily.objects.filter(pk=daily.pk).update(
                read_seconds=F("read_seconds") + delta,
                updated_at=now,
            )
    return delta


def record_share_event(day_key: str) -> bool:
    if not DAY_KEY_PATTERN.match(day_key):
        return False
    now = timezone.now()
    with transaction.atomic():
        daily, created = AnalyticsDaily.objects.get_or_create(
            day_key=day_key,
            defaults={
                "site_visits": 0,
                "poem_views": 0,
                "read_seconds": 0,
                "share_count": 1,
                "unique_sessions": 0,
                "returning_visits": 0,
                "created_at": now,
                "updated_at": now,
            },
        )
        if not created:
            AnalyticsDaily.objects.filter(pk=daily.pk).update(
                share_count=F("share_count") + 1,
                updated_at=now,
            )
    return True
