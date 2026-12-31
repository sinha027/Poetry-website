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
    writing_intro = models.TextField(max_length=800, blank=True, default="", db_column="writingIntro")
    country = models.CharField(max_length=80, blank=True, default="")
    language = models.CharField(
        max_length=40,
        default="English",
        validators=[MinLengthValidator(2)],
    )
    genres = models.JSONField(default=list, blank=True)
    social_links = models.JSONField(default=dict, blank=True, db_column="socialLinks")
    website = models.CharField(max_length=300, blank=True, default="")
    is_public = models.BooleanField(default=True, db_column="isPublic", db_index=True)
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


class NotificationFrequency(models.TextChoices):
    INSTANT = "instant", "Instant"
    HOURLY = "hourly", "Hourly Digest"
    DAILY = "daily", "Daily Digest"
    OFF = "off", "Paused"


class AuthorPermissions(TimestampedPreservedModel):
    """Admin-configured moderation & analytics capabilities per approved author."""

    author = models.OneToOneField(
        AuthorProfile,
        on_delete=models.CASCADE,
        primary_key=True,
        related_name="permissions",
    )
    can_moderate_comments = models.BooleanField(default=True, db_column="canModerateComments")
    can_restrict_readers = models.BooleanField(default=True, db_column="canRestrictReaders")
    can_suspend_readers = models.BooleanField(default=False, db_column="canSuspendReaders")
    can_deactivate_readers = models.BooleanField(default=False, db_column="canDeactivateReaders")
    can_reinstate_readers = models.BooleanField(default=False, db_column="canReinstateReaders")
    can_view_detailed_analytics = models.BooleanField(default=True, db_column="canViewDetailedAnalytics")
    can_export_analytics = models.BooleanField(default=True, db_column="canExportAnalytics")
    can_manage_account_requests = models.BooleanField(default=True, db_column="canManageAccountRequests")
    max_suspension_days = models.PositiveIntegerField(default=30, db_column="maxSuspensionDays")
    updated_by_id = models.CharField(max_length=128, blank=True, default="", db_column="updatedById")

    class Meta:
        db_table = "sv_author_permissions"
        verbose_name = "Author Permissions"
        verbose_name_plural = "Author Permissions"

    def __str__(self) -> str:
        return f"Permissions<{self.author_id}>"


class AuthorNotificationPreference(TimestampedPreservedModel):
    """Per-author notification aggregation and delivery frequency preferences."""

    author = models.OneToOneField(
        AuthorProfile,
        on_delete=models.CASCADE,
        primary_key=True,
        related_name="notification_preferences",
    )
    frequency = models.CharField(
        max_length=16,
        choices=NotificationFrequency.choices,
        default=NotificationFrequency.INSTANT,
    )
    aggregate_repetitive = models.BooleanField(default=True, db_column="aggregateRepetitive")
    notify_likes = models.BooleanField(default=True, db_column="notifyLikes")
    notify_comments = models.BooleanField(default=True, db_column="notifyComments")
    notify_follows = models.BooleanField(default=True, db_column="notifyFollows")
    notify_bookmarks = models.BooleanField(default=True, db_column="notifyBookmarks")
    notify_milestones = models.BooleanField(default=True, db_column="notifyMilestones")
    notify_moderation = models.BooleanField(default=True, db_column="notifyModeration")
    notify_admin_messages = models.BooleanField(default=True, db_column="notifyAdminMessages")

    class Meta:
        db_table = "sv_author_notification_prefs"
        verbose_name = "Author Notification Preference"
        verbose_name_plural = "Author Notification Preferences"

    def __str__(self) -> str:
        return f"NotifPrefs<{self.author_id}: {self.frequency}>"

