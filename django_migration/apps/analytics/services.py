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


def _sanitize_referral(raw: str | None) -> str:
    val = truncate_string((raw or "direct").strip().lower(), 120)
    return val or "direct"


def _sanitize_device(raw: str | None) -> str:
    val = (raw or "unknown").strip().lower()
    if val in {"desktop", "mobile", "tablet"}:
        return val
    return "unknown"


def _resolve_poem_meta(poem_id: str) -> tuple[str, int]:
    """Return `(author_id, min_completion_seconds)` for accurate completion tracking."""
    from apps.poetry.models import Poem

    poem = Poem.objects.filter(poem_id=poem_id).only("author_id", "content").first()
    if not poem:
        return "", 15
    words = len([w for w in (poem.content or "").split() if w])
    # Reliable completion requires reading at least ~15s (or scaled by length, capped 120s)
    min_secs = max(12, min(120, int(words * 0.28)))
    return poem.author_id, min_secs


def record_granular_poem_open(
    *,
    visitor_id: str,
    poem_id: str,
    day_key: str,
    session_id: str,
    is_returning_visitor: bool,
    is_shared_arrival: bool,
    reader_id: str = "",
    referral_source: str = "direct",
    device_category: str = "unknown",
    consent_granted: bool = True,
) -> dict | None:
    """Record a poem open/revisit event and start/resume a ReadingSession."""
    import uuid
    from .models import (
        InteractionEventType,
        PoemView,
        ReaderInteraction,
        ReadingProgress,
        ReadingSession,
    )

    if not VISITOR_ID_PATTERN.match(visitor_id) or not ID_PATTERN.match(poem_id) or not DAY_KEY_PATTERN.match(day_key):
        return None
    if not consent_granted:
        return {"recorded": False, "reason": "consent_declined"}

    safe_session = truncate_string(session_id or f"s_{uuid.uuid4().hex[:12]}", 96)
    author_id, _ = _resolve_poem_meta(poem_id)
    now = timezone.now()
    safe_ref = _sanitize_referral(referral_source)
    safe_dev = _sanitize_device(device_category)
    session_key = f"{safe_session}_{poem_id}"[:224]
    progress_id = build_composite_id(visitor_id, poem_id)

    with transaction.atomic():
        is_revisit = PoemView.objects.filter(visitor_id=visitor_id, poem_id=poem_id).exists()
        # Prevent duplicate rapid page-refresh events within the same active session
        existing_session = ReadingSession.objects.filter(session_key=session_key).first()
        if not existing_session:
            PoemView.objects.create(
                event_id=f"pv_{uuid.uuid4().hex[:20]}",
                poem_id=poem_id,
                author_id=author_id,
                visitor_id=visitor_id,
                reader_id=truncate_string(reader_id, 128),
                session_id=safe_session,
                day_key=day_key,
                is_revisit=is_revisit,
                is_returning_visitor=bool(is_returning_visitor),
                is_shared_arrival=bool(is_shared_arrival),
                referral_source=safe_ref,
                device_category=safe_dev,
                consent_granted=True,
                viewed_at=now,
            )
            ReadingSession.objects.create(
                session_key=session_key,
                session_id=safe_session,
                poem_id=poem_id,
                author_id=author_id,
                visitor_id=visitor_id,
                reader_id=truncate_string(reader_id, 128),
                day_key=day_key,
                started_at=now,
                duration_seconds=0,
                max_scroll_depth=0,
                completed_reading=False,
                left_early=False,
                is_revisit=is_revisit,
                referral_source=safe_ref,
                device_category=safe_dev,
                consent_granted=True,
                is_active=True,
                updated_at=now,
            )
            progress, p_created = ReadingProgress.objects.get_or_create(
                progress_id=progress_id,
                defaults={
                    "visitor_id": visitor_id,
                    "reader_id": truncate_string(reader_id, 128),
                    "poem_id": poem_id,
                    "author_id": author_id,
                    "session_count": 1,
                    "last_read_at": now,
                },
            )
            if not p_created:
                ReadingProgress.objects.filter(pk=progress.pk).update(
                    session_count=F("session_count") + 1,
                    reader_id=truncate_string(reader_id, 128) or progress.reader_id,
                    last_read_at=now,
                )
            ReaderInteraction.objects.create(
                interaction_id=f"ri_{uuid.uuid4().hex[:20]}",
                author_id=author_id,
                poem_id=poem_id,
                reader_id=truncate_string(reader_id, 128),
                visitor_id=visitor_id,
                event_type=InteractionEventType.POEM_REVISITED if is_revisit else InteractionEventType.POEM_OPENED,
                metadata={"referral": safe_ref, "device": safe_dev, "session_id": safe_session},
                day_key=day_key,
                created_at=now,
            )
            from apps.poetry.models import Poem
            Poem.objects.filter(poem_id=poem_id).update(view_count=F("view_count") + 1)
            poem_obj = Poem.objects.filter(poem_id=poem_id).first()
            if poem_obj:
                from apps.authors.services import maybe_emit_poem_milestones
                maybe_emit_poem_milestones(poem_obj)
    return {"recorded": True, "sessionKey": session_key, "isRevisit": is_revisit}


def update_reading_session(
    *,
    visitor_id: str,
    poem_id: str,
    session_id: str,
    day_key: str,
    delta_seconds: float | int = 0,
    scroll_depth: int = 0,
    is_ending: bool = False,
    reader_id: str = "",
    consent_granted: bool = True,
) -> dict | None:
    """Update active reading duration, scroll milestones (25/50/75/100), and completion state."""
    import uuid
    from .models import InteractionEventType, ReaderInteraction, ReadingProgress, ReadingSession

    if not VISITOR_ID_PATTERN.match(visitor_id) or not ID_PATTERN.match(poem_id) or not DAY_KEY_PATTERN.match(day_key):
        return None
    if not consent_granted:
        return {"recorded": False, "reason": "consent_declined"}

    safe_session = truncate_string(session_id or "", 96)
    if not safe_session:
        return None
    session_key = f"{safe_session}_{poem_id}"[:224]
    author_id, min_complete_secs = _resolve_poem_meta(poem_id)
    delta = clamp_read_delta(delta_seconds) if float(delta_seconds or 0) >= 1 else 0
    depth = max(0, min(100, int(scroll_depth or 0)))
    now = timezone.now()
    progress_id = build_composite_id(visitor_id, poem_id)

    with transaction.atomic():
        session, _ = ReadingSession.objects.get_or_create(
            session_key=session_key,
            defaults={
                "session_id": safe_session,
                "poem_id": poem_id,
                "author_id": author_id,
                "visitor_id": visitor_id,
                "reader_id": truncate_string(reader_id, 128),
                "day_key": day_key,
                "started_at": now,
                "duration_seconds": 0,
                "max_scroll_depth": 0,
                "is_active": True,
                "updated_at": now,
            },
        )
        new_duration = session.duration_seconds + delta
        new_depth = max(session.max_scroll_depth, depth)
        was_completed = session.completed_reading
        now_completed = was_completed or (new_depth >= 90 and new_duration >= min_complete_secs)
        left_early = bool(is_ending and not now_completed and new_duration < 15 and new_depth < 30)

        session.duration_seconds = new_duration
        session.max_scroll_depth = new_depth
        session.completed_reading = now_completed
        session.left_early = left_early
        session.updated_at = now
        if reader_id and not session.reader_id:
            session.reader_id = truncate_string(reader_id, 128)
        if is_ending:
            session.ended_at = now
            session.is_active = False
        session.save()

        progress, _ = ReadingProgress.objects.get_or_create(
            progress_id=progress_id,
            defaults={
                "visitor_id": visitor_id,
                "reader_id": truncate_string(reader_id, 128),
                "poem_id": poem_id,
                "author_id": author_id,
                "max_scroll_depth": new_depth,
                "total_duration_seconds": delta,
                "session_count": 1,
                "last_read_at": now,
            },
        )
        milestone_updates = {}
        if new_depth >= 25 and not progress.milestone_25_at:
            milestone_updates["milestone_25_at"] = now
        if new_depth >= 50 and not progress.milestone_50_at:
            milestone_updates["milestone_50_at"] = now
        if new_depth >= 75 and not progress.milestone_75_at:
            milestone_updates["milestone_75_at"] = now
        if new_depth >= 95 and not progress.milestone_100_at:
            milestone_updates["milestone_100_at"] = now

        ReadingProgress.objects.filter(pk=progress.pk).update(
            max_scroll_depth=max(progress.max_scroll_depth, new_depth),
            total_duration_seconds=F("total_duration_seconds") + delta,
            completed_count=F("completed_count") + (1 if (now_completed and not was_completed) else 0),
            last_read_at=now,
            **milestone_updates,
        )

        if is_ending:
            ReaderInteraction.objects.create(
                interaction_id=f"ri_{uuid.uuid4().hex[:20]}",
                author_id=author_id,
                poem_id=poem_id,
                reader_id=truncate_string(reader_id, 128),
                visitor_id=visitor_id,
                event_type=InteractionEventType.SESSION_ENDED,
                metadata={"duration_seconds": new_duration, "max_scroll_depth": new_depth, "completed": now_completed},
                day_key=day_key,
                created_at=now,
            )

    return {
        "recorded": True,
        "durationSeconds": new_duration,
        "maxScrollDepth": new_depth,
        "completed": now_completed,
        "leftEarly": left_early,
    }


def record_poem_share_detail(
    *,
    poem_id: str,
    day_key: str,
    share_type: str = "postcard",
    visitor_id: str = "",
    reader_id: str = "",
    referral_source: str = "direct",
) -> bool:
    """Record a poem-specific share/copy-link event and increment daily & poem counters."""
    import uuid
    from apps.poetry.models import Poem
    from .models import InteractionEventType, PoemShare, ReaderInteraction, ShareType

    if not DAY_KEY_PATTERN.match(day_key):
        return False
    record_share_event(day_key)
    if not poem_id or not ID_PATTERN.match(poem_id):
        return True
    allowed_types = {t.value for t in ShareType}
    safe_type = share_type if share_type in allowed_types else ShareType.POSTCARD
    author_id, _ = _resolve_poem_meta(poem_id)
    now = timezone.now()
    with transaction.atomic():
        PoemShare.objects.create(
            share_id=f"sh_{uuid.uuid4().hex[:20]}",
            poem_id=poem_id,
            author_id=author_id,
            visitor_id=truncate_string(visitor_id, 64),
            reader_id=truncate_string(reader_id, 128),
            share_type=safe_type,
            referral_source=_sanitize_referral(referral_source),
            day_key=day_key,
            created_at=now,
        )
        Poem.objects.filter(poem_id=poem_id).update(share_count=F("share_count") + 1)
        ReaderInteraction.objects.create(
            interaction_id=f"ri_{uuid.uuid4().hex[:20]}",
            author_id=author_id,
            poem_id=poem_id,
            reader_id=truncate_string(reader_id, 128),
            visitor_id=truncate_string(visitor_id, 64),
            event_type=InteractionEventType.COPY_LINK if safe_type == ShareType.COPY_LINK else InteractionEventType.SHARE,
            metadata={"share_type": safe_type},
            day_key=day_key,
            created_at=now,
        )
    return True

