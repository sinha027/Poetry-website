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


def toggle_bookmark(reader_id: str, poem: Poem) -> dict:
    bookmark_id = build_composite_id(reader_id, poem.poem_id)
    with transaction.atomic():
        existing = Bookmark.objects.select_for_update().filter(pk=bookmark_id).first()
        if existing:
            existing.delete()
            Poem.objects.filter(pk=poem.pk).update(
                bookmark_count=Greatest(F("bookmark_count") - 1, 0)
            )
            bookmarked = False
        else:
            Bookmark.objects.create(
                bookmark_id=bookmark_id,
                reader_id=reader_id,
                poem_id=poem.poem_id,
                poem=poem,
                created_at=timezone.now(),
            )
            Poem.objects.filter(pk=poem.pk).update(bookmark_count=F("bookmark_count") + 1)
            bookmarked = True
        poem.refresh_from_db(fields=["bookmark_count"])
    return {"bookmarked": bookmarked, "bookmarkId": bookmark_id, "bookmarkCount": poem.bookmark_count}


def toggle_like(reader_id: str, reader_name: str, poem: Poem) -> dict:
    like_id = build_composite_id(reader_id, poem.poem_id)
    with transaction.atomic():
        existing = Like.objects.select_for_update().filter(pk=like_id).first()
        if existing:
            existing.delete()
            Poem.objects.filter(pk=poem.pk).update(like_count=Greatest(F("like_count") - 1, 0))
            liked = False
        else:
            now = timezone.now()
            Like.objects.create(
                like_id=like_id,
                reader_id=reader_id,
                poem_id=poem.poem_id,
                poem=poem,
                created_at=now,
            )
            Poem.objects.filter(pk=poem.pk).update(like_count=F("like_count") + 1)
            if poem.author_id and poem.author_id != reader_id:
                notif_id = f"like_{like_id}"
                Notification.objects.update_or_create(
                    notification_id=notif_id,
                    defaults={
                        "recipient_id": poem.author_id,
                        "type": NotificationType.LIKE,
                        "message": f'{truncate_string(reader_name, 80)} appreciated your poem "{truncate_string(poem.title, 80)}".',
                        "related_id": poem.poem_id,
                        "is_read": False,
                        "created_at": now,
                    },
                )
            liked = True
        poem.refresh_from_db(fields=["like_count"])
    cache.delete(PUBLIC_LIBRARY_CACHE_KEY)
    return {"liked": liked, "likeId": like_id, "likeCount": poem.like_count}


def toggle_follow(reader_id: str, reader_name: str, author: AuthorProfile) -> dict:
    follow_id = build_composite_id(reader_id, author.uid)
    with transaction.atomic():
        existing = Follow.objects.select_for_update().filter(pk=follow_id).first()
        if existing:
            existing.delete()
            AuthorProfile.objects.filter(pk=author.pk).update(
                follower_count=Greatest(F("follower_count") - 1, 0)
            )
            following = False
        else:
            now = timezone.now()
            Follow.objects.create(
                follow_id=follow_id,
                reader_id=reader_id,
                author_id=author.uid,
                author=author,
                created_at=now,
            )
            AuthorProfile.objects.filter(pk=author.pk).update(follower_count=F("follower_count") + 1)
            if author.uid != reader_id:
                notif_id = f"follow_{follow_id}"
                Notification.objects.update_or_create(
                    notification_id=notif_id,
                    defaults={
                        "recipient_id": author.uid,
                        "type": NotificationType.NEW_FOLLOWER,
                        "message": f"{truncate_string(reader_name, 80)} began following your poetry.",
                        "related_id": reader_id,
                        "is_read": False,
                        "created_at": now,
                    },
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
        )
        if poem.author_id and poem.author_id != reader_id:
            notif_id = f"cmt_notif_{comment_id}"
            Notification.objects.create(
                notification_id=notif_id,
                recipient_id=poem.author_id,
                type=NotificationType.COMMENT,
                message=f'{truncate_string(reader_name, 80)} commented on "{truncate_string(poem.title, 80)}".',
                related_id=poem.poem_id,
                is_read=False,
                created_at=now,
            )
    cache.delete(PUBLIC_LIBRARY_CACHE_KEY)
    return comment
