"""Core views: health check, SPA entry, siteSettings, admins, composite public-library & admin-dashboard."""
from __future__ import annotations

from django.conf import settings
from django.core.cache import cache
from django.db.models import Count
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from django.views import View
from rest_framework import generics, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.authentication.models import User
from apps.authentication.serializers import UserProfileSerializer
from apps.authors.models import ApprovalStatus, AuthorApplicationPrivate, AuthorProfile
from apps.authors.serializers import AuthorApplicationPrivateSerializer, AuthorProfileSerializer
from apps.engagement.models import Comment, CommentStatus, Like
from apps.moderation.models import Report
from apps.moderation.serializers import ReportSerializer
from apps.poetry.models import Category, Collection, CollectionStatus, Poem, PoemStatus
from apps.poetry.serializers import CategorySerializer, CollectionSerializer, PoemSerializer

from .models import AdminRecord, SiteSettings
from .permissions import IsPlatformAdmin, IsPlatformAdminOrReadOnly
from .serializers import AdminRecordSerializer, SiteSettingsSerializer

PUBLIC_LIBRARY_CACHE_KEY = "sv_public_library_v1"


class HealthCheckView(APIView):
    """Lightweight readiness probe for containers/orchestrators."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"status": "ok", "service": "silent-verse-django"})


class SpaEntryView(View):
    """Serves the existing built React + Vite `dist/index.html` when available."""

    def get(self, request, *args, **kwargs):
        index_path = settings.FRONTEND_DIST_DIR / "index.html"
        if index_path.exists():
            return FileResponse(open(index_path, "rb"), content_type="text/html; charset=utf-8")
        return HttpResponse(
            "<h1>The Silent Verse — Django API Blueprint</h1>"
            "<p>API docs available at <a href='/api/docs/'>/api/docs/</a>. "
            "Build the React frontend into <code>dist/</code> to serve the SPA here.</p>",
            content_type="text/html; charset=utf-8",
        )


class PublicLibraryView(APIView):
    """Exact parity with `fetchPublicLibrary()` in `src/services/firestoreService.ts`."""

    permission_classes = [AllowAny]

    def get(self, request):
        cached = cache.get(PUBLIC_LIBRARY_CACHE_KEY)
        if cached is not None:
            return Response(cached)

        poems = Poem.objects.filter(status=PoemStatus.PUBLISHED).select_related("author")[:60]
        authors = AuthorProfile.objects.filter(approval_status=ApprovalStatus.APPROVED)[:50]
        collections = Collection.objects.filter(status=CollectionStatus.PUBLISHED).prefetch_related("collection_items")[:40]
        categories = Category.objects.all()[:30]

        like_rows = Like.objects.values("poem_id").annotate(total=Count("like_id"))
        like_counts = {row["poem_id"]: row["total"] for row in like_rows}

        comment_rows = (
            Comment.objects.filter(status=CommentStatus.VISIBLE)
            .values("poem_id")
            .annotate(total=Count("comment_id"))
        )
        comment_counts = {row["poem_id"]: row["total"] for row in comment_rows}

        book_obj = SiteSettings.objects.filter(setting_id="book").first()
        book_settings = SiteSettingsSerializer(book_obj).data if book_obj else None

        payload = {
            "poems": PoemSerializer(poems, many=True).data,
            "authors": AuthorProfileSerializer(authors, many=True).data,
            "collections": CollectionSerializer(collections, many=True).data,
            "categories": CategorySerializer(categories, many=True).data,
            "likeCounts": like_counts,
            "commentCounts": comment_counts,
            "bookSettings": book_settings,
        }
        cache.set(PUBLIC_LIBRARY_CACHE_KEY, payload, timeout=60)
        return Response(payload)


class BookSettingsView(generics.RetrieveUpdateAPIView):
    """Singleton `siteSettings/book` endpoint (public GET, admin PUT/PATCH)."""

    permission_classes = [IsPlatformAdminOrReadOnly]
    serializer_class = SiteSettingsSerializer

    def get_object(self) -> SiteSettings:
        obj, _ = SiteSettings.objects.get_or_create(
            setting_id="book",
            defaults={
                "author_name": "Vivek Sinha",
                "author_subtitle": "",
                "about_heading": "About the Author",
                "about_bio": "Author biography not yet configured.",
                "book_brief": "The Silent Verse — Magical Love",
                "linkedin_url": "",
            },
        )
        return obj

    def perform_update(self, serializer):
        serializer.save(updated_at=timezone.now())
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)


class AdminRecordViewSet(viewsets.ModelViewSet):
    """Admin-only management of `admins/{uid}` records."""

    queryset = AdminRecord.objects.all()
    serializer_class = AdminRecordSerializer
    permission_classes = [IsPlatformAdmin]


class AdminDashboardSummaryView(APIView):
    """Exact parity with `fetchAdminDashboardData()` (admin only)."""

    permission_classes = [IsPlatformAdmin]

    def get(self, request):
        users = User.objects.all()[:100]
        authors = AuthorProfile.objects.all()[:100]
        applications = AuthorApplicationPrivate.objects.all()[:100]
        poems = Poem.objects.all().order_by("-created_at")[:100]
        collections = Collection.objects.all()[:100]
        reports = Report.objects.all()[:100]
        categories = Category.objects.all()[:50]

        return Response(
            {
                "users": UserProfileSerializer(users, many=True).data,
                "authors": AuthorProfileSerializer(authors, many=True).data,
                "applications": AuthorApplicationPrivateSerializer(applications, many=True).data,
                "poems": PoemSerializer(poems, many=True).data,
                "collections": CollectionSerializer(collections, many=True).data,
                "reports": ReportSerializer(reports, many=True).data,
                "categories": CategorySerializer(categories, many=True).data,
            },
            status=status.HTTP_200_OK,
        )
