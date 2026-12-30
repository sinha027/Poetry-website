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
