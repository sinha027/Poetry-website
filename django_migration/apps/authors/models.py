"""Author models mapping Firestore `authorProfiles` and `authorApplications`."""
from __future__ import annotations

from django.core.validators import MinLengthValidator
from django.db import models

from apps.core.models import TimestampedPreservedModel
from apps.core.validators import id_validator, username_validator


class ApprovalStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class AuthorProfile(TimestampedPreservedModel):
    """Firestore collection: `authorProfiles/{uid}` (public when approved)."""

    uid = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        help_text="Matches User.uid / authorProfiles doc ID.",
    )
    user = models.OneToOneField(
        "authentication.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="author_profile",
        db_constraint=False,
        help_text="Loose FK to preserve historical records even if a user doc is absent.",
    )
    pen_name = models.CharField(
        max_length=100,
        validators=[MinLengthValidator(1)],
        db_column="penName",
    )
    username = models.CharField(
        max_length=40,
        validators=[username_validator],
        db_index=True,
    )
    profile_image = models.CharField(
        max_length=1000,
        blank=True,
        default="",
        db_column="profileImage",
    )
    biography = models.TextField(max_length=1200, blank=True, default="")
    country = models.CharField(max_length=80, blank=True, default="")
    language = models.CharField(
        max_length=40,
        default="English",
        validators=[MinLengthValidator(2)],
    )
    genres = models.JSONField(default=list, blank=True)
    social_links = models.JSONField(default=dict, blank=True, db_column="socialLinks")
    website = models.CharField(max_length=300, blank=True, default="")
    approval_status = models.CharField(
        max_length=16,
        choices=ApprovalStatus.choices,
        default=ApprovalStatus.PENDING,
        db_column="approvalStatus",
        db_index=True,
    )
    is_featured = models.BooleanField(default=False, db_column="isFeatured", db_index=True)
    follower_count = models.PositiveIntegerField(default=0, db_column="followerCount")

    class Meta:
        db_table = "sv_author_profiles"
        verbose_name = "Author Profile"
        verbose_name_plural = "Author Profiles"
        ordering = ["-is_featured", "-follower_count", "pen_name"]
        indexes = [
            models.Index(fields=["approval_status", "is_featured"], name="idx_author_approval_feat"),
        ]

    def __str__(self) -> str:
        return f"{self.pen_name} ({self.approval_status})"


class AuthorApplicationPrivate(TimestampedPreservedModel):
    """Firestore collection: `authorApplications/{uid}` (strict PII: owner/admin only)."""

    uid = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
    )
    user = models.OneToOneField(
        "authentication.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="author_application",
        db_constraint=False,
    )
    full_name_private = models.CharField(max_length=120, db_column="fullNamePrivate")
    email_private = models.EmailField(max_length=254, db_column="emailPrivate")
    pen_name = models.CharField(max_length=100, db_column="penName")
    agreed_to_policies = models.BooleanField(default=False, db_column="agreedToPolicies")
    status = models.CharField(
        max_length=16,
        choices=ApprovalStatus.choices,
        default=ApprovalStatus.PENDING,
        db_index=True,
    )

    class Meta:
        db_table = "sv_author_applications"
        verbose_name = "Author Application (Private PII)"
        verbose_name_plural = "Author Applications (Private PII)"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Application<{self.uid}: {self.status}>"
