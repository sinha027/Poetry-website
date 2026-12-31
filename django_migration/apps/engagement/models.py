"""Engagement models mapping 6 Firestore collections:
`bookmarks`, `likes`, `follows`, `readingHistory`, `comments`, `notifications`.

Deterministic composite document IDs (`{readerId}_{poemId}`, `{readerId}_{authorId}`)
are preserved verbatim as primary keys to ensure 100% lossless migration and
idempotent re-imports.
"""
from __future__ import annotations

from django.core.validators import MinLengthValidator
from django.db import models
from django.utils import timezone

from apps.core.validators import id_validator


class CommentStatus(models.TextChoices):
    VISIBLE = "visible", "Visible"
    HIDDEN = "hidden", "Hidden"


class NotificationType(models.TextChoices):
    LIKE = "like", "Like"
    COMMENT = "comment", "Comment"
    COMMENT_REPLY = "comment_reply", "Comment Reply"
    NEW_FOLLOWER = "new_follower", "New Follower"
    BOOKMARK = "bookmark", "Bookmark"
    VIEW_MILESTONE = "view_milestone", "View Milestone"
    POPULAR_MILESTONE = "popular_milestone", "Popular Poem Milestone"
    READER_INTERACTION = "reader_interaction", "Reader Interaction"
    COMMENT_REPORT = "comment_report", "Comment Report"
    MODERATION_ACTION = "moderation_action", "Moderation Action"
    ACCOUNT_RESTRICTION = "account_restriction", "Account Restriction"
    ADMIN_MESSAGE = "admin_message", "Administrative Message"
    AUTHOR_APPROVAL = "author_approval", "Author Approval"
    NEW_POEM = "new_poem", "New Poem"


class Bookmark(models.Model):
    """Firestore collection: `bookmarks/{readerId}_{poemId}`."""

    bookmark_id = models.CharField(
        primary_key=True,
        max_length=260,
        validators=[id_validator],
        db_column="bookmarkId",
    )
    reader_id = models.CharField(max_length=128, db_column="readerId", db_index=True)
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    poem = models.ForeignKey(
        "poetry.Poem",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="bookmarks",
        db_constraint=False,
    )
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")

    class Meta:
        db_table = "sv_bookmarks"
        constraints = [
            models.UniqueConstraint(fields=["reader_id", "poem_id"], name="uniq_bookmark_reader_poem"),
        ]
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.bookmark_id


class Like(models.Model):
    """Firestore collection: `likes/{readerId}_{poemId}` (publicly readable counts)."""

    like_id = models.CharField(
        primary_key=True,
        max_length=260,
        validators=[id_validator],
        db_column="likeId",
    )
    reader_id = models.CharField(max_length=128, db_column="readerId", db_index=True)
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    poem = models.ForeignKey(
        "poetry.Poem",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="likes",
        db_constraint=False,
    )
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")

    class Meta:
        db_table = "sv_likes"
        constraints = [
            models.UniqueConstraint(fields=["reader_id", "poem_id"], name="uniq_like_reader_poem"),
        ]
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.like_id


class Follow(models.Model):
    """Firestore collection: `follows/{readerId}_{authorId}`."""

    follow_id = models.CharField(
        primary_key=True,
        max_length=260,
        validators=[id_validator],
        db_column="followId",
    )
    reader_id = models.CharField(max_length=128, db_column="readerId", db_index=True)
    author_id = models.CharField(max_length=128, db_column="authorId", db_index=True)
    author = models.ForeignKey(
        "authors.AuthorProfile",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="followers",
        db_constraint=False,
    )
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")

    class Meta:
        db_table = "sv_follows"
        constraints = [
            models.UniqueConstraint(fields=["reader_id", "author_id"], name="uniq_follow_reader_author"),
        ]
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.follow_id


class ReadingHistory(models.Model):
    """Firestore collection: `readingHistory/{readerId}_{poemId}`."""

    history_id = models.CharField(
        primary_key=True,
        max_length=260,
        validators=[id_validator],
        db_column="historyId",
    )
    reader_id = models.CharField(max_length=128, db_column="readerId", db_index=True)
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    poem = models.ForeignKey(
        "poetry.Poem",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="reading_history_entries",
        db_constraint=False,
    )
    last_read_at = models.DateTimeField(default=timezone.now, db_column="lastReadAt", db_index=True)

    class Meta:
        db_table = "sv_reading_history"
        verbose_name_plural = "Reading Histories"
        constraints = [
            models.UniqueConstraint(fields=["reader_id", "poem_id"], name="uniq_history_reader_poem"),
        ]
        ordering = ["-last_read_at"]

    def __str__(self) -> str:
        return self.history_id


class Comment(models.Model):
    """Firestore collection: `comments/{commentId}`."""

    comment_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="commentId",
    )
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    poem = models.ForeignKey(
        "poetry.Poem",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="comments",
        db_constraint=False,
    )
    reader_id = models.CharField(max_length=128, db_column="readerId", db_index=True)
    reader_name = models.CharField(max_length=100, db_column="readerName")
    content = models.TextField(max_length=1000, validators=[MinLengthValidator(1)])
    status = models.CharField(
        max_length=16,
        choices=CommentStatus.choices,
        default=CommentStatus.VISIBLE,
        db_index=True,
    )
    is_deleted = models.BooleanField(default=False, db_column="isDeleted", db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_column="deletedAt")
    deleted_by_id = models.CharField(max_length=128, blank=True, default="", db_column="deletedById")
    moderation_reason = models.CharField(max_length=320, blank=True, default="", db_column="moderationReason")
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    class Meta:
        db_table = "sv_comments"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["poem_id", "status"], name="idx_comment_poem_status"),
            models.Index(fields=["poem_id", "is_deleted"], name="idx_comment_poem_del"),
        ]

    def __str__(self) -> str:
        return f"Comment<{self.comment_id}: {self.poem_id}>"


class CommentReply(models.Model):
    """Reply thread entries attached to a poem comment."""

    reply_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="replyId",
    )
    comment = models.ForeignKey(
        Comment,
        on_delete=models.CASCADE,
        related_name="replies",
    )
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    author_id = models.CharField(max_length=128, db_column="authorId", db_index=True)
    author_name = models.CharField(max_length=100, db_column="authorName")
    is_poem_author = models.BooleanField(default=False, db_column="isPoemAuthor")
    content = models.TextField(max_length=1000, validators=[MinLengthValidator(1)])
    status = models.CharField(
        max_length=16,
        choices=CommentStatus.choices,
        default=CommentStatus.VISIBLE,
        db_index=True,
    )
    is_deleted = models.BooleanField(default=False, db_column="isDeleted", db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_column="deletedAt")
    deleted_by_id = models.CharField(max_length=128, blank=True, default="", db_column="deletedById")
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    class Meta:
        db_table = "sv_comment_replies"
        verbose_name = "Comment Reply"
        verbose_name_plural = "Comment Replies"
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"Reply<{self.reply_id} -> {self.comment_id}>"


class Notification(models.Model):
    """Firestore collection: `notifications/{notificationId}`."""

    notification_id = models.CharField(
        primary_key=True,
        max_length=320,
        validators=[id_validator],
        db_column="notificationId",
    )
    recipient_id = models.CharField(max_length=128, db_column="recipientId", db_index=True)
    type = models.CharField(
        max_length=24,
        choices=NotificationType.choices,
        default=NotificationType.NEW_POEM,
    )
    message = models.CharField(max_length=320)
    related_id = models.CharField(max_length=128, blank=True, default="", db_column="relatedId")
    is_read = models.BooleanField(default=False, db_column="isRead", db_index=True)
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)

    class Meta:
        db_table = "sv_notifications"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient_id", "is_read"], name="idx_notif_recip_read"),
        ]

    def __str__(self) -> str:
        return f"Notification<{self.notification_id} -> {self.recipient_id}>"


# Canonical aliases matching Author Command Center domain vocabulary
PoemBookmark = Bookmark
PoemLike = Like
AuthorFollow = Follow
PoemComment = Comment
AuthorNotification = Notification

