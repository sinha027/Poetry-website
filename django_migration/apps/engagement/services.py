"""Atomic engagement services ported verbatim from `src/services/firestoreService.ts`."""
from __future__ import annotations

import time
import uuid

from django.core.cache import cache
from django.db import transaction
from django.db.models import F
from django.db.models.functions import Greatest
from django.utils import timezone

from apps.authors.models import AuthorProfile
from apps.core.utils import build_composite_id, truncate_string
from apps.poetry.models import Poem

from .models import (
    Bookmark,
    Comment,
    CommentStatus,
    Follow,
    Like,
    Notification,
    NotificationType,
    ReadingHistory,
)

PUBLIC_LIBRARY_CACHE_KEY = "sv_public_library_v1"


def _log_interaction(author_id: str, poem_id: str, reader_id: str, event_type: str, metadata: dict | None = None) -> None:
    from apps.analytics.models import ReaderInteraction
    from apps.core.utils import get_today_day_key

    ReaderInteraction.objects.create(
        interaction_id=f"ri_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:6]}",
        author_id=author_id or "",
        poem_id=poem_id or "",
        reader_id=reader_id or "",
        event_type=event_type,
        metadata=metadata or {},
        day_key=get_today_day_key(),
        created_at=timezone.now(),
    )


def toggle_bookmark(reader_id: str, poem: Poem) -> dict:
    from apps.analytics.models import InteractionEventType
    from apps.authors.permissions import is_reader_restricted_from_interacting
    from apps.authors.services import send_author_notification

    bookmark_id = build_composite_id(reader_id, poem.poem_id)
    with transaction.atomic():
        existing = Bookmark.objects.select_for_update().filter(pk=bookmark_id).first()
        if existing:
            existing.delete()
            Poem.objects.filter(pk=poem.pk).update(
                bookmark_count=Greatest(F("bookmark_count") - 1, 0)
            )
            _log_interaction(poem.author_id, poem.poem_id, reader_id, InteractionEventType.BOOKMARK_REMOVE)
            bookmarked = False
        else:
            if poem.author_id and is_reader_restricted_from_interacting(poem.author_id, reader_id):
                raise PermissionError("Your account is restricted from interacting with this author's poems.")
            Bookmark.objects.create(
                bookmark_id=bookmark_id,
                reader_id=reader_id,
                poem_id=poem.poem_id,
                poem=poem,
                created_at=timezone.now(),
            )
            Poem.objects.filter(pk=poem.pk).update(bookmark_count=F("bookmark_count") + 1)
            _log_interaction(poem.author_id, poem.poem_id, reader_id, InteractionEventType.BOOKMARK_ADD)
            if poem.author_id and poem.author_id != reader_id:
                send_author_notification(
                    author_id=poem.author_id,
                    notif_type=NotificationType.BOOKMARK,
                    message=f'A reader bookmarked your poem "{truncate_string(poem.title, 70)}".',
                    related_id=poem.poem_id,
                )
            bookmarked = True
        poem.refresh_from_db(fields=["bookmark_count"])
    return {"bookmarked": bookmarked, "bookmarkId": bookmark_id, "bookmarkCount": poem.bookmark_count}


def toggle_like(reader_id: str, reader_name: str, poem: Poem) -> dict:
    from apps.analytics.models import InteractionEventType
    from apps.authors.permissions import is_reader_restricted_from_interacting
    from apps.authors.services import maybe_emit_poem_milestones, send_author_notification

    like_id = build_composite_id(reader_id, poem.poem_id)
    with transaction.atomic():
        existing = Like.objects.select_for_update().filter(pk=like_id).first()
        if existing:
            existing.delete()
            Poem.objects.filter(pk=poem.pk).update(like_count=Greatest(F("like_count") - 1, 0))
            _log_interaction(poem.author_id, poem.poem_id, reader_id, InteractionEventType.UNLIKE)
            liked = False
        else:
            if poem.author_id and is_reader_restricted_from_interacting(poem.author_id, reader_id):
                raise PermissionError("Your account is restricted from interacting with this author's poems.")
            now = timezone.now()
            Like.objects.create(
                like_id=like_id,
                reader_id=reader_id,
                poem_id=poem.poem_id,
                poem=poem,
                created_at=now,
            )
            Poem.objects.filter(pk=poem.pk).update(like_count=F("like_count") + 1)
            _log_interaction(poem.author_id, poem.poem_id, reader_id, InteractionEventType.LIKE)
            if poem.author_id and poem.author_id != reader_id:
                send_author_notification(
                    author_id=poem.author_id,
                    notif_type=NotificationType.LIKE,
                    message=f'{truncate_string(reader_name, 80)} appreciated your poem "{truncate_string(poem.title, 80)}".',
                    related_id=poem.poem_id,
                    dedup_key=f"like_{like_id}",
                )
            liked = True
        poem.refresh_from_db(fields=["like_count"])
        if liked:
            maybe_emit_poem_milestones(poem)
    cache.delete(PUBLIC_LIBRARY_CACHE_KEY)
    return {"liked": liked, "likeId": like_id, "likeCount": poem.like_count}


def toggle_follow(reader_id: str, reader_name: str, author: AuthorProfile) -> dict:
    from apps.analytics.models import InteractionEventType
    from apps.authors.permissions import is_reader_restricted_from_interacting
    from apps.authors.services import send_author_notification

    follow_id = build_composite_id(reader_id, author.uid)
    with transaction.atomic():
        existing = Follow.objects.select_for_update().filter(pk=follow_id).first()
        if existing:
            existing.delete()
            AuthorProfile.objects.filter(pk=author.pk).update(
                follower_count=Greatest(F("follower_count") - 1, 0)
            )
            _log_interaction(author.uid, "", reader_id, InteractionEventType.UNFOLLOW)
            following = False
        else:
            if is_reader_restricted_from_interacting(author.uid, reader_id):
                raise PermissionError("Your account is restricted from interacting with this author.")
            now = timezone.now()
            Follow.objects.create(
                follow_id=follow_id,
                reader_id=reader_id,
                author_id=author.uid,
                author=author,
                created_at=now,
            )
            AuthorProfile.objects.filter(pk=author.pk).update(follower_count=F("follower_count") + 1)
            _log_interaction(author.uid, "", reader_id, InteractionEventType.FOLLOW)
            if author.uid != reader_id:
                send_author_notification(
                    author_id=author.uid,
                    notif_type=NotificationType.NEW_FOLLOWER,
                    message=f"{truncate_string(reader_name, 80)} began following your poetry.",
                    related_id=reader_id,
                    dedup_key=f"follow_{follow_id}",
                )
            following = True
        author.refresh_from_db(fields=["follower_count"])
    return {"following": following, "followId": follow_id, "followerCount": author.follower_count}


def record_reading_history(reader_id: str, poem: Poem) -> ReadingHistory:
    history_id = build_composite_id(reader_id, poem.poem_id)
    now = timezone.now()
    with transaction.atomic():
        entry, _ = ReadingHistory.objects.update_or_create(
            history_id=history_id,
            defaults={
                "reader_id": reader_id,
                "poem_id": poem.poem_id,
                "poem": poem,
                "last_read_at": now,
            },
        )
        Poem.objects.filter(pk=poem.pk).update(view_count=F("view_count") + 1)
    return entry


def add_comment(poem: Poem, reader_id: str, reader_name: str, content: str) -> Comment:
    from apps.analytics.models import InteractionEventType
    from apps.authors.permissions import is_reader_blocked_from_commenting
    from apps.authors.services import send_author_notification

    if poem.author_id and poem.author_id != reader_id and is_reader_blocked_from_commenting(poem.author_id, reader_id):
        raise PermissionError("You are restricted from commenting on this author's poems.")
    cleaned = truncate_string(content, 1000)
    if not cleaned:
        raise ValueError("Comment cannot be empty.")
    now = timezone.now()
    comment_id = f"cmt_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
    with transaction.atomic():
        comment = Comment.objects.create(
            comment_id=comment_id,
            poem_id=poem.poem_id,
            poem=poem,
            reader_id=reader_id,
            reader_name=truncate_string(reader_name, 100),
            content=cleaned,
            status=CommentStatus.VISIBLE,
            created_at=now,
            updated_at=now,
        )
        _log_interaction(poem.author_id, poem.poem_id, reader_id, InteractionEventType.COMMENT, {"comment_id": comment_id})
        if poem.author_id and poem.author_id != reader_id:
            send_author_notification(
                author_id=poem.author_id,
                notif_type=NotificationType.COMMENT,
                message=f'{truncate_string(reader_name, 80)} commented on "{truncate_string(poem.title, 80)}".',
                related_id=poem.poem_id,
                dedup_key=f"cmt_notif_{comment_id}",
            )
    cache.delete(PUBLIC_LIBRARY_CACHE_KEY)
    return comment


def add_comment_reply(comment: Comment, user, content: str, is_poem_author: bool = False):
    from .models import CommentReply

    cleaned = truncate_string(content, 1000)
    if not cleaned:
        raise ValueError("Reply cannot be empty.")
    now = timezone.now()
    reply_id = f"rep_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
    with transaction.atomic():
        reply = CommentReply.objects.create(
            reply_id=reply_id,
            comment=comment,
            poem_id=comment.poem_id,
            author_id=str(user.pk),
            author_name=truncate_string(getattr(user, "display_name", "Reader"), 100),
            is_poem_author=is_poem_author,
            content=cleaned,
            status=CommentStatus.VISIBLE,
            created_at=now,
            updated_at=now,
        )
        if comment.reader_id and comment.reader_id != str(user.pk):
            Notification.objects.create(
                notification_id=f"rep_notif_{reply_id}",
                recipient_id=comment.reader_id,
                type=NotificationType.COMMENT_REPLY,
                message=f"{truncate_string(reply.author_name, 60)} replied to your comment.",
                related_id=comment.poem_id,
                is_read=False,
                created_at=now,
            )
    return reply

