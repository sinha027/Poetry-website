from django.contrib import admin

from .models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor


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
