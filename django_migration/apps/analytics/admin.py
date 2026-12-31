from django.contrib import admin

from .models import (
    AnalyticsDaily,
    AnalyticsPoemView,
    AnalyticsVisitor,
    PoemShare,
    PoemView,
    ReaderInteraction,
    ReadingProgress,
    ReadingSession,
)


@admin.register(AnalyticsVisitor)
class AnalyticsVisitorAdmin(admin.ModelAdmin):
    list_display = ("visitor_id", "visit_count", "total_read_seconds", "is_authenticated_reader", "last_seen_at")
    list_filter = ("is_authenticated_reader",)
    search_fields = ("visitor_id", "last_poem_id")


@admin.register(AnalyticsPoemView)
class AnalyticsPoemViewAdmin(admin.ModelAdmin):
    list_display = ("view_key", "poem_id", "view_count", "read_seconds", "is_returning_visitor", "is_shared_arrival")
    list_filter = ("is_returning_visitor", "is_shared_arrival")
    search_fields = ("view_key", "visitor_id", "poem_id")


@admin.register(AnalyticsDaily)
class AnalyticsDailyAdmin(admin.ModelAdmin):
    list_display = ("day_key", "site_visits", "poem_views", "read_seconds", "share_count", "unique_sessions", "returning_visits")
    ordering = ("-day_key",)


@admin.register(PoemView)
class PoemViewAdmin(admin.ModelAdmin):
    list_display = ("event_id", "poem_id", "author_id", "visitor_id", "device_category", "is_returning_visitor", "is_revisit", "viewed_at")
    list_filter = ("device_category", "is_returning_visitor", "is_revisit")
    search_fields = ("poem_id", "author_id", "visitor_id", "referral_source")


@admin.register(ReadingSession)
class ReadingSessionAdmin(admin.ModelAdmin):
    list_display = ("session_id", "poem_id", "author_id", "duration_seconds", "max_scroll_depth", "completed_reading", "left_early", "started_at")
    list_filter = ("completed_reading", "left_early", "device_category")
    search_fields = ("poem_id", "author_id", "visitor_id")


@admin.register(ReadingProgress)
class ReadingProgressAdmin(admin.ModelAdmin):
    list_display = ("progress_id", "poem_id", "visitor_id", "max_scroll_depth", "updated_at")
    search_fields = ("poem_id", "visitor_id")


@admin.register(PoemShare)
class PoemShareAdmin(admin.ModelAdmin):
    list_display = ("share_id", "poem_id", "author_id", "share_type", "created_at")
    list_filter = ("share_type",)
    search_fields = ("poem_id", "author_id")


@admin.register(ReaderInteraction)
class ReaderInteractionAdmin(admin.ModelAdmin):
    list_display = ("interaction_id", "author_id", "poem_id", "reader_id", "event_type", "created_at")
    list_filter = ("event_type",)
    search_fields = ("author_id", "poem_id", "reader_id")
