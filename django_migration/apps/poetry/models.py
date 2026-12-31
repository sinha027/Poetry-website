"""Poetry models mapping Firestore `categories`, `poems`, and `collections`.

Preserves exact string document IDs, denormalized author fields for zero-loss
historical accuracy, stanza/newline spacing in `content`, and ordered
collection membership via `CollectionPoem` + JSON `poem_ids_raw`.
"""
from __future__ import annotations

from django.core.validators import MinLengthValidator
from django.db import models
from django.utils import timezone

from apps.core.models import TimestampedPreservedModel
from apps.core.validators import id_validator, slug_validator


class PoemStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"
    ARCHIVED = "archived", "Archived"


class CollectionStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"
    ARCHIVED = "archived", "Archived"


class PoemReviewStatus(models.TextChoices):
    NONE = "none", "Not Submitted"
    PENDING_REVIEW = "pending_review", "Pending Review"
    APPROVED = "approved", "Approved"
    CHANGES_REQUESTED = "changes_requested", "Changes Requested"


class Category(models.Model):
    """Firestore collection: `categories/{categoryId}`."""

    category_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="categoryId",
    )
    name = models.CharField(max_length=60, validators=[MinLengthValidator(1)])
    slug = models.CharField(max_length=60, db_index=True)
    description = models.TextField(max_length=300, blank=True, default="")
    image = models.CharField(max_length=1000, blank=True, default="")

    class Meta:
        db_table = "sv_categories"
        verbose_name = "Poetry Category"
        verbose_name_plural = "Poetry Categories"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Poem(TimestampedPreservedModel):
    """Firestore collection: `poems/{poemId}`."""

    poem_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="poemId",
    )
    # Denormalized author snapshot (preserved verbatim from Firestore)
    author_id = models.CharField(max_length=128, db_column="authorId", db_index=True)
    author = models.ForeignKey(
        "authors.AuthorProfile",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="poems",
        db_constraint=False,
    )
    author_pen_name = models.CharField(max_length=100, db_column="authorPenName")
    author_username = models.CharField(max_length=40, blank=True, default="", db_column="authorUsername")
    author_avatar = models.CharField(max_length=1000, blank=True, default="", db_column="authorAvatar")

    title = models.CharField(max_length=160, validators=[MinLengthValidator(1)])
    subtitle = models.CharField(max_length=200, blank=True, default="")
    content = models.TextField(max_length=25000, validators=[MinLengthValidator(1)])
    excerpt = models.TextField(max_length=500, blank=True, default="")
    intro = models.TextField(max_length=800, blank=True, default="")

    category = models.CharField(max_length=60, default="Love", db_index=True)
    tags = models.JSONField(default=list, blank=True)
    language = models.CharField(
        max_length=40,
        default="English",
        validators=[MinLengthValidator(2)],
        db_index=True,
    )
    collection_id = models.CharField(
        max_length=128,
        blank=True,
        default="",
        db_column="collectionId",
        db_index=True,
    )
    collection_title = models.CharField(
        max_length=160,
        blank=True,
        default="",
        db_column="collectionTitle",
    )
    cover_image = models.CharField(max_length=1000, blank=True, default="", db_column="coverImage")
    slug = models.CharField(max_length=160, validators=[slug_validator], db_index=True)

    status = models.CharField(
        max_length=16,
        choices=PoemStatus.choices,
        default=PoemStatus.PUBLISHED,
        db_index=True,
    )
    comments_enabled = models.BooleanField(default=True, db_column="commentsEnabled")
    copyright_declaration = models.BooleanField(default=True, db_column="copyrightDeclaration")
    is_featured = models.BooleanField(default=False, db_column="isFeatured", db_index=True)
    is_daily_verse = models.BooleanField(default=False, db_column="isDailyVerse", db_index=True)

    published_at = models.DateTimeField(
        default=timezone.now,
        null=True,
        blank=True,
        db_column="publishedAt",
        db_index=True,
    )
    scheduled_for = models.DateTimeField(
        null=True,
        blank=True,
        db_column="scheduledFor",
        db_index=True,
    )
    review_status = models.CharField(
        max_length=24,
        choices=PoemReviewStatus.choices,
        default=PoemReviewStatus.NONE,
        db_column="reviewStatus",
        db_index=True,
    )
    is_deleted = models.BooleanField(default=False, db_column="isDeleted", db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_column="deletedAt")

    view_count = models.PositiveIntegerField(default=0, db_column="viewCount")
    like_count = models.PositiveIntegerField(default=0, db_column="likeCount")
    bookmark_count = models.PositiveIntegerField(default=0, db_column="bookmarkCount")
    share_count = models.PositiveIntegerField(default=0, db_column="shareCount")

    class Meta:
        db_table = "sv_poems"
        verbose_name = "Poem"
        verbose_name_plural = "Poems"
        ordering = ["-published_at", "-created_at"]
        indexes = [
            models.Index(fields=["status", "-published_at"], name="idx_poem_status_pub"),
            models.Index(fields=["status", "category"], name="idx_poem_status_cat"),
            models.Index(fields=["author_id", "status"], name="idx_poem_author_status"),
            models.Index(fields=["is_featured", "is_daily_verse"], name="idx_poem_flags"),
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.poem_id})"


class Collection(TimestampedPreservedModel):
    """Firestore collection: `collections/{collectionId}`."""

    collection_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="collectionId",
    )
    author_id = models.CharField(max_length=128, db_column="authorId", db_index=True)
    author = models.ForeignKey(
        "authors.AuthorProfile",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="collections",
        db_constraint=False,
    )
    author_pen_name = models.CharField(max_length=100, db_column="authorPenName")
    title = models.CharField(max_length=160, validators=[MinLengthValidator(1)])
    subtitle = models.CharField(max_length=200, blank=True, default="")
    description = models.TextField(max_length=1500, validators=[MinLengthValidator(5)])
    cover_image = models.CharField(max_length=1000, blank=True, default="", db_column="coverImage")
    genre = models.CharField(max_length=60, default="Love", db_index=True)
    language = models.CharField(
        max_length=40,
        default="English",
        validators=[MinLengthValidator(2)],
    )
    # Exact ordered array snapshot preserved from Firestore `poemIds`
    poem_ids = models.JSONField(default=list, blank=True, db_column="poemIds")
    poems = models.ManyToManyField(
        Poem,
        through="CollectionPoem",
        related_name="in_collections",
        blank=True,
    )
    publication_date = models.CharField(
        max_length=32,
        blank=True,
        default="",
        db_column="publicationDate",
    )
    status = models.CharField(
        max_length=16,
        choices=CollectionStatus.choices,
        default=CollectionStatus.PUBLISHED,
        db_index=True,
    )

    class Meta:
        db_table = "sv_collections"
        verbose_name = "Poetry Collection"
        verbose_name_plural = "Poetry Collections"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "genre"], name="idx_col_status_genre"),
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.collection_id})"


class CollectionPoem(models.Model):
    """Ordered relational join table mirroring `collections.poemIds[]`."""

    collection = models.ForeignKey(
        Collection,
        on_delete=models.CASCADE,
        related_name="collection_items",
    )
    poem = models.ForeignKey(
        Poem,
        on_delete=models.CASCADE,
        related_name="collection_memberships",
        db_constraint=False,
    )
    position = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "sv_collection_poems"
        unique_together = (("collection", "poem"),)
        ordering = ["position", "id"]

    def __str__(self) -> str:
        return f"{self.collection_id}[{self.position}] -> {self.poem_id}"


class PoemRevision(models.Model):
    """Immutable snapshot created whenever an author saves or edits a poem."""

    revision_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="revisionId",
    )
    poem = models.ForeignKey(
        Poem,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="revisions",
        db_constraint=False,
    )
    poem_id_raw = models.CharField(max_length=128, db_column="poemIdRaw", db_index=True)
    version_number = models.PositiveIntegerField(default=1, db_column="versionNumber")
    editor_id = models.CharField(max_length=128, db_column="editorId", db_index=True)
    title = models.CharField(max_length=160)
    subtitle = models.CharField(max_length=200, blank=True, default="")
    content = models.TextField(max_length=25000)
    excerpt = models.TextField(max_length=500, blank=True, default="")
    intro = models.TextField(max_length=800, blank=True, default="")
    category = models.CharField(max_length=60, default="Love")
    status = models.CharField(max_length=16, choices=PoemStatus.choices, default=PoemStatus.DRAFT)
    change_summary = models.CharField(max_length=240, blank=True, default="", db_column="changeSummary")
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)

    class Meta:
        db_table = "sv_poem_revisions"
        verbose_name = "Poem Revision"
        verbose_name_plural = "Poem Revisions"
        ordering = ["-version_number", "-created_at"]
        indexes = [
            models.Index(fields=["poem_id_raw", "-version_number"], name="idx_rev_poem_ver"),
        ]

    def __str__(self) -> str:
        return f"Revision<{self.poem_id_raw} v{self.version_number}>"

