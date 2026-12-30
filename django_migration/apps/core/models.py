"""Core models mapping Firestore collections `admins` and `siteSettings`."""
from __future__ import annotations

from django.core.validators import MinLengthValidator
from django.db import models
from django.utils import timezone

from .validators import id_validator


class TimestampedPreservedModel(models.Model):
    """Abstract base preserving original Firestore ISO UTC timestamps during import.

    Unlike `auto_now_add=True` / `auto_now=True`, explicit defaults let our
    migration importer retain historical `createdAt` / `updatedAt` verbatim.
    """

    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    class Meta:
        abstract = True


class AdminRecord(models.Model):
    """Firestore collection: `admins/{uid}`."""

    uid = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        help_text="Matches Firebase Auth UID document ID in admins/{uid}.",
    )
    email = models.EmailField(max_length=254, blank=True, default="")
    role = models.CharField(max_length=40, default="admin")
    note = models.CharField(max_length=240, blank=True, default="")
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")

    class Meta:
        db_table = "sv_admins"
        verbose_name = "Administrator Record"
        verbose_name_plural = "Administrator Records"
        ordering = ["uid"]

    def __str__(self) -> str:
        return f"Admin<{self.uid}>"


class SiteSettings(models.Model):
    """Firestore collection: `siteSettings/{docId}` (singleton key `'book'`).

    Superset column lengths accommodate both `firebase-blueprint.json` and
    `firestore.rules` (see `docs/SCHEMA_COMPATIBILITY.md`).
    """

    setting_id = models.CharField(
        primary_key=True,
        max_length=64,
        default="book",
        validators=[id_validator],
        db_column="settingId",
    )
    author_name = models.CharField(
        max_length=120,
        validators=[MinLengthValidator(1)],
        db_column="authorName",
    )
    author_subtitle = models.CharField(
        max_length=200,
        blank=True,
        default="",
        db_column="authorSubtitle",
    )
    about_heading = models.CharField(
        max_length=140,
        default="About the Author",
        validators=[MinLengthValidator(1)],
        db_column="aboutHeading",
    )
    about_bio = models.TextField(
        max_length=4000,
        validators=[MinLengthValidator(10)],
        db_column="aboutBio",
    )
    book_brief = models.TextField(
        max_length=1000,
        validators=[MinLengthValidator(5)],
        db_column="bookBrief",
    )
    linkedin_url = models.CharField(
        max_length=400,
        blank=True,
        default="",
        db_column="linkedinUrl",
    )
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    class Meta:
        db_table = "sv_site_settings"
        verbose_name = "Site Settings"
        verbose_name_plural = "Site Settings"

    def __str__(self) -> str:
        return f"SiteSettings<{self.setting_id}: {self.author_name}>"
