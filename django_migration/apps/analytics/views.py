from __future__ import annotations

import csv

from django.http import HttpResponse
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.permissions import IsPlatformAdmin
from apps.core.utils import get_today_day_key
from apps.poetry.models import Poem
from apps.poetry.serializers import PoemSerializer

from .models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor
from .serializers import (
    AnalyticsDailySerializer,
    AnalyticsPoemViewSerializer,
    AnalyticsVisitorSerializer,
)
from .services import flush_read_time, record_poem_view, record_share_event, record_site_visit


class AnalyticsVisitView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "analytics"

    def post(self, request):
        ok = record_site_visit(
            visitor_id=str(request.data.get("visitorId", "")),
            day_key=str(request.data.get("dayKey") or get_today_day_key()),
            is_new_session=bool(request.data.get("isNewSession", False)),
            is_returning_visitor=bool(request.data.get("isReturningVisitor", False)),
            is_authenticated_reader=bool(request.user and request.user.is_authenticated),
        )
        if not ok:
            return Response({"error": "Invalid analytics visit parameters."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"recorded": True})


class AnalyticsPoemViewEndpoint(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "analytics"

    def post(self, request):
        ok = record_poem_view(
            visitor_id=str(request.data.get("visitorId", "")),
            poem_id=str(request.data.get("poemId", "")),
            day_key=str(request.data.get("dayKey") or get_today_day_key()),
            is_new_poem_view_this_session=bool(request.data.get("isNewPoemViewThisSession", False)),
            is_returning_visitor=bool(request.data.get("isReturningVisitor", False)),
            is_shared_arrival=bool(request.data.get("isSharedArrival", False)),
            is_authenticated_reader=bool(request.user and request.user.is_authenticated),
        )
        if not ok:
            return Response({"error": "Invalid analytics poem view parameters."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"recorded": True})


class AnalyticsReadTimeView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "analytics"

    def post(self, request):
        try:
            raw_delta = float(request.data.get("deltaSeconds", 0))
        except (TypeError, ValueError):
            return Response({"error": "deltaSeconds must be numeric."}, status=status.HTTP_400_BAD_REQUEST)

        clamped = flush_read_time(
            visitor_id=str(request.data.get("visitorId", "")),
            poem_id=str(request.data.get("poemId", "")),
            day_key=str(request.data.get("dayKey") or get_today_day_key()),
            delta_seconds=raw_delta,
            is_authenticated_reader=bool(request.user and request.user.is_authenticated),
        )
        if clamped is None:
            return Response({"error": "Invalid read-time parameters."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"recorded": True, "clampedDeltaSeconds": clamped})


class AnalyticsShareView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "analytics"

    def post(self, request):
        ok = record_share_event(str(request.data.get("dayKey") or get_today_day_key()))
        if not ok:
            return Response({"error": "Invalid dayKey."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"recorded": True})


class AuthorAnalyticsDashboardView(APIView):
    """Exact parity with `fetchAuthorAnalyticsData()` (admin-only)."""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        visitors = AnalyticsVisitor.objects.all().order_by("-last_seen_at")[:500]
        poem_views = AnalyticsPoemView.objects.all()[:1000]
        daily = AnalyticsDaily.objects.all().order_by("day_key")[:90]
        poems = Poem.objects.all().order_by("-created_at")[:100]

        return Response(
            {
                "visitors": AnalyticsVisitorSerializer(visitors, many=True).data,
                "poemViews": AnalyticsPoemViewSerializer(poem_views, many=True).data,
                "daily": AnalyticsDailySerializer(daily, many=True).data,
                "poems": PoemSerializer(poems, many=True).data,
            }
        )


class AuthorAnalyticsCsvExportView(APIView):
    """Admin-only CSV export matching `AuthorAnalyticsDashboard` export button."""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="silent-verse-analytics-daily.csv"'
        writer = csv.writer(response)
        writer.writerow(
            ["dayKey", "siteVisits", "poemViews", "readSeconds", "shareCount", "uniqueSessions", "returningVisits"]
        )
        for row in AnalyticsDaily.objects.all().order_by("day_key"):
            writer.writerow(
                [
                    row.day_key,
                    row.site_visits,
                    row.poem_views,
                    row.read_seconds,
                    row.share_count,
                    row.unique_sessions,
                    row.returning_visits,
                ]
            )
        return response


class SessionOpenAnalyticsView(APIView):
    """Consent-aware granular poem open/revisit + reading session initializer."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "analytics"

    def post(self, request):
        from .services import record_granular_poem_open

        reader_id = str(request.user.pk) if (request.user and request.user.is_authenticated) else ""
        res = record_granular_poem_open(
            visitor_id=str(request.data.get("visitorId", "")),
            poem_id=str(request.data.get("poemId", "")),
            day_key=str(request.data.get("dayKey") or get_today_day_key()),
            session_id=str(request.data.get("sessionId", "")),
            is_returning_visitor=bool(request.data.get("isReturningVisitor", False)),
            is_shared_arrival=bool(request.data.get("isSharedArrival", False)),
            reader_id=reader_id,
            referral_source=str(request.data.get("referralSource", "direct")),
            device_category=str(request.data.get("deviceCategory", "unknown")),
            consent_granted=bool(request.data.get("consentGranted", True)),
        )
        if res is None:
            return Response({"error": "Invalid session parameters."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(res)


class SessionUpdateAnalyticsView(APIView):
    """Consent-aware reading duration, scroll depth (25/50/75/100%), and completion updater."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "analytics"

    def post(self, request):
        from .services import update_reading_session

        try:
            delta = float(request.data.get("deltaSeconds", 0))
            depth = int(request.data.get("scrollDepth", 0))
        except (TypeError, ValueError):
            return Response({"error": "Invalid numeric telemetry fields."}, status=status.HTTP_400_BAD_REQUEST)

        reader_id = str(request.user.pk) if (request.user and request.user.is_authenticated) else ""
        res = update_reading_session(
            visitor_id=str(request.data.get("visitorId", "")),
            poem_id=str(request.data.get("poemId", "")),
            session_id=str(request.data.get("sessionId", "")),
            day_key=str(request.data.get("dayKey") or get_today_day_key()),
            delta_seconds=delta,
            scroll_depth=depth,
            is_ending=bool(request.data.get("isEnding", False)),
            reader_id=reader_id,
            consent_granted=bool(request.data.get("consentGranted", True)),
        )
        if res is None:
            return Response({"error": "Invalid session update parameters."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(res)


class PoemShareDetailAnalyticsView(APIView):
    """Record poem-specific share and copy-link actions."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "analytics"

    def post(self, request):
        from .services import record_poem_share_detail

        reader_id = str(request.user.pk) if (request.user and request.user.is_authenticated) else ""
        ok = record_poem_share_detail(
            poem_id=str(request.data.get("poemId", "")),
            day_key=str(request.data.get("dayKey") or get_today_day_key()),
            share_type=str(request.data.get("shareType", "postcard")),
            visitor_id=str(request.data.get("visitorId", "")),
            reader_id=reader_id,
            referral_source=str(request.data.get("referralSource", "direct")),
        )
        if not ok:
            return Response({"error": "Invalid share parameters."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"recorded": True})

