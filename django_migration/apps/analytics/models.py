"""Analytics models mapping `analyticsVisitors`, `analyticsPoemViews`, `analyticsDaily`.

Stores only opaque random visitor identifiers — zero IP addresses, device
fingerprints, or reader emails. Strictly admin-readable.
"""
from __future__ import annotations

from django.db import models
from django.utils import timezone

from apps.core.models import TimestampedPreservedModel
from apps.core.validators import day_key_validator, view_key_validator, visitor_id_validator


class AnalyticsVisitor(TimestampedPreservedModel):
    """Firestore collection: `analyticsVisitors/{visitorId}`."""

    visitor_id = models.CharField(
        primary_key=True,
        max_length=64,
        validators=[visitor_id_validator],
        db_column="visitorId",
    )
    visit_count = models.PositiveIntegerField(default=1, db_column="visitCount")
    total_read_seconds = models.PositiveIntegerField(default=0, db_column="totalReadSeconds")
    is_authenticated_reader = models.BooleanField(default=False, db_column="isAuthenticatedReader")
    last_poem_id = models.CharField(max_length=128, blank=True, default="", db_column="lastPoemId")
    first_seen_at = models.DateTimeField(default=timezone.now, db_column="firstSeenAt")
    last_seen_at = models.DateTimeField(default=timezone.now, db_column="lastSeenAt", db_index=True)

    class Meta:
        db_table = "sv_analytics_visitors"
        ordering = ["-last_seen_at"]

    def __str__(self) -> str:
        return f"Visitor<{self.visitor_id}>"


class AnalyticsPoemView(TimestampedPreservedModel):
    """Firestore collection: `analyticsPoemViews/{visitorId}_{poemId}`."""

    view_key = models.CharField(
        primary_key=True,
        max_length=196,
        validators=[view_key_validator],
        db_column="viewKey",
    )
    visitor_id = models.CharField(max_length=64, validators=[visitor_id_validator], db_column="visitorId", db_index=True)
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    view_count = models.PositiveIntegerField(default=1, db_column="viewCount")
    read_seconds = models.PositiveIntegerField(default=0, db_column="readSeconds")
    is_returning_visitor = models.BooleanField(default=False, db_column="isReturningVisitor")
    return_visits = models.PositiveIntegerField(default=0, db_column="returnVisits")
    is_shared_arrival = models.BooleanField(default=False, db_column="isSharedArrival")
    last_viewed_at = models.DateTimeField(default=timezone.now, db_column="lastViewedAt", db_index=True)

    class Meta:
        db_table = "sv_analytics_poem_views"
        ordering = ["-last_viewed_at"]
        constraints = [
            models.UniqueConstraint(fields=["visitor_id", "poem_id"], name="uniq_analytics_visitor_poem"),
        ]

    def __str__(self) -> str:
        return self.view_key


class AnalyticsDaily(TimestampedPreservedModel):
    """Firestore collection: `analyticsDaily/{YYYY-MM-DD}`."""

    day_key = models.CharField(
        primary_key=True,
        max_length=10,
        validators=[day_key_validator],
        db_column="dayKey",
    )
    site_visits = models.PositiveIntegerField(default=0, db_column="siteVisits")
    poem_views = models.PositiveIntegerField(default=0, db_column="poemViews")
    read_seconds = models.PositiveIntegerField(default=0, db_column="readSeconds")
    share_count = models.PositiveIntegerField(default=0, db_column="shareCount")
    unique_sessions = models.PositiveIntegerField(default=0, db_column="uniqueSessions")
    returning_visits = models.PositiveIntegerField(default=0, db_column="returningVisits")

    class Meta:
        db_table = "sv_analytics_daily"
        verbose_name_plural = "Analytics Daily Rollups"
        ordering = ["day_key"]

    def __str__(self) -> str:
        return f"Daily<{self.day_key}>"


class DeviceCategory(models.TextChoices):
    DESKTOP = "desktop", "Desktop"
    MOBILE = "mobile", "Mobile"
    TABLET = "tablet", "Tablet"
    UNKNOWN = "unknown", "Unknown"


class ShareType(models.TextChoices):
    POSTCARD = "postcard", "Postcard Export"
    COPY_LINK = "copy_link", "Copy Link"
    NATIVE_SHARE = "native_share", "Native Share"
    SOCIAL = "social", "Social Share"


class InteractionEventType(models.TextChoices):
    POEM_OPENED = "poem_opened", "Poem Opened"
    POEM_REVISITED = "poem_revisited", "Poem Revisited"
    SESSION_STARTED = "session_started", "Reading Session Started"
    SESSION_ENDED = "session_ended", "Reading Session Ended"
    SCROLL_MILESTONE = "scroll_milestone", "Scroll Milestone"
    LIKE = "like", "Liked"
    UNLIKE = "unlike", "Unliked"
    COMMENT = "comment", "Commented"
    BOOKMARK_ADD = "bookmark_add", "Bookmarked"
    BOOKMARK_REMOVE = "bookmark_remove", "Bookmark Removed"
    FOLLOW = "follow", "Followed Author"
    UNFOLLOW = "unfollow", "Unfollowed Author"
    SHARE = "share", "Shared Poem"
    COPY_LINK = "copy_link", "Copied Link"


class PoemView(models.Model):
    """Granular poem view event log collected after Command Center rollout.

    Never stores IP addresses, emails, phone numbers, or browser fingerprints.
    """

    event_id = models.CharField(primary_key=True, max_length=128, db_column="eventId")
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    author_id = models.CharField(max_length=128, blank=True, default="", db_column="authorId", db_index=True)
    visitor_id = models.CharField(max_length=64, validators=[visitor_id_validator], db_column="visitorId", db_index=True)
    reader_id = models.CharField(max_length=128, blank=True, default="", db_column="readerId", db_index=True)
    session_id = models.CharField(max_length=96, db_column="sessionId", db_index=True)
    day_key = models.CharField(max_length=10, validators=[day_key_validator], db_column="dayKey", db_index=True)
    is_revisit = models.BooleanField(default=False, db_column="isRevisit")
    is_returning_visitor = models.BooleanField(default=False, db_column="isReturningVisitor")
    is_shared_arrival = models.BooleanField(default=False, db_column="isSharedArrival")
    referral_source = models.CharField(max_length=120, blank=True, default="direct", db_column="referralSource")
    device_category = models.CharField(
        max_length=16,
        choices=DeviceCategory.choices,
        default=DeviceCategory.UNKNOWN,
        db_column="deviceCategory",
    )
    consent_granted = models.BooleanField(default=True, db_column="consentGranted")
    viewed_at = models.DateTimeField(default=timezone.now, db_column="viewedAt", db_index=True)

    class Meta:
        db_table = "sv_poem_view_events"
        ordering = ["-viewed_at"]
        indexes = [
            models.Index(fields=["author_id", "day_key"], name="idx_pv_author_day"),
            models.Index(fields=["poem_id", "day_key"], name="idx_pv_poem_day"),
            models.Index(fields=["poem_id", "visitor_id"], name="idx_pv_poem_visitor"),
        ]

    def __str__(self) -> str:
        return f"PoemView<{self.poem_id}:{self.visitor_id}>"


class ReadingSession(models.Model):
    """Per-session active reading duration and scroll-depth tracking."""

    session_key = models.CharField(primary_key=True, max_length=224, db_column="sessionKey")
    session_id = models.CharField(max_length=96, db_column="sessionId", db_index=True)
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    author_id = models.CharField(max_length=128, blank=True, default="", db_column="authorId", db_index=True)
    visitor_id = models.CharField(max_length=64, validators=[visitor_id_validator], db_column="visitorId", db_index=True)
    reader_id = models.CharField(max_length=128, blank=True, default="", db_column="readerId", db_index=True)
    day_key = models.CharField(max_length=10, validators=[day_key_validator], db_column="dayKey", db_index=True)
    started_at = models.DateTimeField(default=timezone.now, db_column="startedAt", db_index=True)
    ended_at = models.DateTimeField(null=True, blank=True, db_column="endedAt")
    duration_seconds = models.PositiveIntegerField(default=0, db_column="durationSeconds")
    max_scroll_depth = models.PositiveSmallIntegerField(default=0, db_column="maxScrollDepth")
    # Reliable completion requires BOTH scroll >= 90% and minimum reading duration
    completed_reading = models.BooleanField(default=False, db_column="completedReading")
    left_early = models.BooleanField(default=False, db_column="leftEarly")
    is_revisit = models.BooleanField(default=False, db_column="isRevisit")
    referral_source = models.CharField(max_length=120, blank=True, default="direct", db_column="referralSource")
    device_category = models.CharField(
        max_length=16,
        choices=DeviceCategory.choices,
        default=DeviceCategory.UNKNOWN,
        db_column="deviceCategory",
    )
    consent_granted = models.BooleanField(default=True, db_column="consentGranted")
    is_active = models.BooleanField(default=True, db_column="isActive")
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    class Meta:
        db_table = "sv_reading_sessions"
        ordering = ["-started_at"]
        indexes = [
            models.Index(fields=["author_id", "day_key"], name="idx_rs_author_day"),
            models.Index(fields=["poem_id", "day_key"], name="idx_rs_poem_day"),
            models.Index(fields=["poem_id", "completed_reading"], name="idx_rs_poem_comp"),
        ]

    def __str__(self) -> str:
        return f"ReadingSession<{self.session_key}>"


class ReadingProgress(models.Model):
    """Per (visitor, poem) scroll milestone snapshot (25%, 50%, 75%, 100%)."""

    progress_id = models.CharField(primary_key=True, max_length=196, db_column="progressId")
    visitor_id = models.CharField(max_length=64, validators=[visitor_id_validator], db_column="visitorId", db_index=True)
    reader_id = models.CharField(max_length=128, blank=True, default="", db_column="readerId", db_index=True)
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    author_id = models.CharField(max_length=128, blank=True, default="", db_column="authorId", db_index=True)
    milestone_25_at = models.DateTimeField(null=True, blank=True, db_column="milestone25At")
    milestone_50_at = models.DateTimeField(null=True, blank=True, db_column="milestone50At")
    milestone_75_at = models.DateTimeField(null=True, blank=True, db_column="milestone75At")
    milestone_100_at = models.DateTimeField(null=True, blank=True, db_column="milestone100At")
    max_scroll_depth = models.PositiveSmallIntegerField(default=0, db_column="maxScrollDepth")
    total_duration_seconds = models.PositiveIntegerField(default=0, db_column="totalDurationSeconds")
    session_count = models.PositiveIntegerField(default=0, db_column="sessionCount")
    completed_count = models.PositiveIntegerField(default=0, db_column="completedCount")
    last_read_at = models.DateTimeField(default=timezone.now, db_column="lastReadAt", db_index=True)

    class Meta:
        db_table = "sv_reading_progress"
        constraints = [
            models.UniqueConstraint(fields=["visitor_id", "poem_id"], name="uniq_progress_visitor_poem"),
        ]
        ordering = ["-last_read_at"]

    def __str__(self) -> str:
        return f"ReadingProgress<{self.progress_id}>"


class PoemShare(models.Model):
    """Per-event share and copy-link tracking tied to a poem and author."""

    share_id = models.CharField(primary_key=True, max_length=128, db_column="shareId")
    poem_id = models.CharField(max_length=128, db_column="poemId", db_index=True)
    author_id = models.CharField(max_length=128, blank=True, default="", db_column="authorId", db_index=True)
    visitor_id = models.CharField(max_length=64, blank=True, default="", db_column="visitorId")
    reader_id = models.CharField(max_length=128, blank=True, default="", db_column="readerId")
    share_type = models.CharField(
        max_length=24,
        choices=ShareType.choices,
        default=ShareType.POSTCARD,
        db_column="shareType",
    )
    referral_source = models.CharField(max_length=120, blank=True, default="direct", db_column="referralSource")
    day_key = models.CharField(max_length=10, validators=[day_key_validator], db_column="dayKey", db_index=True)
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)

    class Meta:
        db_table = "sv_poem_shares"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["author_id", "day_key"], name="idx_share_author_day"),
            models.Index(fields=["poem_id", "share_type"], name="idx_share_poem_type"),
        ]

    def __str__(self) -> str:
        return f"PoemShare<{self.poem_id}:{self.share_type}>"


class ReaderInteraction(models.Model):
    """Append-only interaction timeline distinguishing current state from history."""

    interaction_id = models.CharField(primary_key=True, max_length=128, db_column="interactionId")
    author_id = models.CharField(max_length=128, blank=True, default="", db_column="authorId", db_index=True)
    poem_id = models.CharField(max_length=128, blank=True, default="", db_column="poemId", db_index=True)
    reader_id = models.CharField(max_length=128, blank=True, default="", db_column="readerId", db_index=True)
    visitor_id = models.CharField(max_length=64, blank=True, default="", db_column="visitorId", db_index=True)
    event_type = models.CharField(
        max_length=24,
        choices=InteractionEventType.choices,
        db_column="eventType",
        db_index=True,
    )
    metadata = models.JSONField(default=dict, blank=True)
    day_key = models.CharField(max_length=10, validators=[day_key_validator], db_column="dayKey", db_index=True)
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)

    class Meta:
        db_table = "sv_reader_interactions"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["author_id", "event_type", "day_key"], name="idx_ri_author_type_day"),
            models.Index(fields=["poem_id", "event_type"], name="idx_ri_poem_type"),
            models.Index(fields=["reader_id", "author_id"], name="idx_ri_reader_author"),
        ]

    def __str__(self) -> str:
        return f"Interaction<{self.event_type}:{self.poem_id or self.author_id}>"

