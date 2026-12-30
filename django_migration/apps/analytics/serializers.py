from __future__ import annotations

from rest_framework import serializers

from .models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor


class AnalyticsVisitorSerializer(serializers.ModelSerializer):
    visitorId = serializers.CharField(source="visitor_id")
    visitCount = serializers.IntegerField(source="visit_count")
    totalReadSeconds = serializers.IntegerField(source="total_read_seconds")
    isAuthenticatedReader = serializers.BooleanField(source="is_authenticated_reader")
    lastPoemId = serializers.CharField(source="last_poem_id")
    firstSeenAt = serializers.DateTimeField(source="first_seen_at")
    lastSeenAt = serializers.DateTimeField(source="last_seen_at")
    createdAt = serializers.DateTimeField(source="created_at")
    updatedAt = serializers.DateTimeField(source="updated_at")

    class Meta:
        model = AnalyticsVisitor
        fields = (
            "visitorId",
            "visitCount",
            "totalReadSeconds",
            "isAuthenticatedReader",
            "lastPoemId",
            "firstSeenAt",
            "lastSeenAt",
            "createdAt",
            "updatedAt",
        )


class AnalyticsPoemViewSerializer(serializers.ModelSerializer):
    viewKey = serializers.CharField(source="view_key")
    visitorId = serializers.CharField(source="visitor_id")
    poemId = serializers.CharField(source="poem_id")
    viewCount = serializers.IntegerField(source="view_count")
    readSeconds = serializers.IntegerField(source="read_seconds")
    isReturningVisitor = serializers.BooleanField(source="is_returning_visitor")
    returnVisits = serializers.IntegerField(source="return_visits")
    isSharedArrival = serializers.BooleanField(source="is_shared_arrival")
    lastViewedAt = serializers.DateTimeField(source="last_viewed_at")
    createdAt = serializers.DateTimeField(source="created_at")
    updatedAt = serializers.DateTimeField(source="updated_at")

    class Meta:
        model = AnalyticsPoemView
        fields = (
            "viewKey",
            "visitorId",
            "poemId",
            "viewCount",
            "readSeconds",
            "isReturningVisitor",
            "returnVisits",
            "isSharedArrival",
            "lastViewedAt",
            "createdAt",
            "updatedAt",
        )


class AnalyticsDailySerializer(serializers.ModelSerializer):
    dayKey = serializers.CharField(source="day_key")
    siteVisits = serializers.IntegerField(source="site_visits")
    poemViews = serializers.IntegerField(source="poem_views")
    readSeconds = serializers.IntegerField(source="read_seconds")
    shareCount = serializers.IntegerField(source="share_count")
    uniqueSessions = serializers.IntegerField(source="unique_sessions")
    returningVisits = serializers.IntegerField(source="returning_visits")
    createdAt = serializers.DateTimeField(source="created_at")
    updatedAt = serializers.DateTimeField(source="updated_at")

    class Meta:
        model = AnalyticsDaily
        fields = (
            "dayKey",
            "siteVisits",
            "poemViews",
            "readSeconds",
            "shareCount",
            "uniqueSessions",
            "returningVisits",
            "createdAt",
            "updatedAt",
        )
