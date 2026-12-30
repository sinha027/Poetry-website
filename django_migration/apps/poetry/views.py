"""Poetry views mirroring `savePoemInDb`, `deletePoemInDb`, `saveCollectionInDb`,
`adminUpdatePoemFlags`, `adminCreateCategory`, and `incrementShareCountInDb`."""
from __future__ import annotations

import time
import uuid

from django.core.cache import cache
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.core.permissions import IsPlatformAdmin, IsPlatformAdminOrReadOnly, is_platform_admin
from apps.core.utils import truncate_string

from .models import Category, Collection, CollectionPoem, CollectionStatus, Poem, PoemStatus
from .serializers import CategorySerializer, CollectionSerializer, PoemSerializer

PUBLIC_LIBRARY_CACHE_KEY = "sv_public_library_v1"


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsPlatformAdminOrReadOnly]
    search_fields = ("name", "slug", "description")

    def perform_create(self, serializer):
        serializer.save()
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)

    def perform_update(self, serializer):
        serializer.save()
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)

    def perform_destroy(self, instance):
        instance.delete()
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)


class PoemViewSet(viewsets.ModelViewSet):
    """Public read for published poems; admin-only create/update/delete (mirrors firestore.rules)."""

    serializer_class = PoemSerializer
    filterset_fields = ("status", "category", "language", "is_featured", "is_daily_verse", "author_id", "collection_id")
    search_fields = ("title", "subtitle", "content", "excerpt", "author_pen_name", "slug")
    ordering_fields = ("published_at", "created_at", "view_count", "like_count", "share_count", "title")

    def get_queryset(self):
        qs = Poem.objects.select_related("author")
        if is_platform_admin(self.request.user):
            return qs
        return qs.filter(status=PoemStatus.PUBLISHED)

    def get_permissions(self):
        if self.action in {"list", "retrieve", "increment_share"}:
            return [permissions.AllowAny()]
        return [IsPlatformAdmin()]

    def perform_create(self, serializer):
        now = timezone.now()
        poem_id = serializer.validated_data.get("poem_id") or f"poem_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
        author_id = serializer.validated_data.get("author_id") or self.request.user.pk
        author_pen_name = truncate_string(
            serializer.validated_data.get("author_pen_name") or getattr(self.request.user, "display_name", "Vivek Sinha"),
            100,
        )
        serializer.save(
            poem_id=poem_id,
            author_id=author_id,
            author_pen_name=author_pen_name,
            published_at=now,
            created_at=now,
            updated_at=now,
        )
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)

    def perform_update(self, serializer):
        serializer.save(updated_at=timezone.now())
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)

    def perform_destroy(self, instance):
        instance.delete()
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)

    @action(detail=True, methods=["post"], url_path="share")
    def increment_share(self, request, pk=None):
        """Atomic +1 share counter matching `incrementShareCountInDb()`."""
        poem = self.get_object()
        Poem.objects.filter(pk=poem.pk).update(share_count=F("share_count") + 1)
        poem.refresh_from_db(fields=["share_count"])
        return Response({"poemId": poem.poem_id, "shareCount": poem.share_count})

    @action(detail=True, methods=["patch"], url_path="flags")
    def update_flags(self, request, pk=None):
        """Admin action matching `adminUpdatePoemFlags()`."""
        poem = self.get_object()
        update_fields = ["updated_at"]
        if "isFeatured" in request.data:
            poem.is_featured = bool(request.data["isFeatured"])
            update_fields.append("is_featured")
        if "isDailyVerse" in request.data:
            poem.is_daily_verse = bool(request.data["isDailyVerse"])
            update_fields.append("is_daily_verse")
        if "status" in request.data:
            next_status = str(request.data["status"])
            if next_status not in {PoemStatus.DRAFT, PoemStatus.PUBLISHED, PoemStatus.ARCHIVED}:
                return Response({"error": "Invalid poem status."}, status=status.HTTP_400_BAD_REQUEST)
            poem.status = next_status
            update_fields.append("status")
        poem.updated_at = timezone.now()
        poem.save(update_fields=update_fields)
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)
        return Response(PoemSerializer(poem).data)


class CollectionViewSet(viewsets.ModelViewSet):
    """Public read for published collections; admin-only create/update/delete."""

    serializer_class = CollectionSerializer
    filterset_fields = ("status", "genre", "language", "author_id")
    search_fields = ("title", "subtitle", "description", "author_pen_name")
    ordering_fields = ("created_at", "title", "publication_date")

    def get_queryset(self):
        qs = Collection.objects.select_related("author").prefetch_related("collection_items")
        if is_platform_admin(self.request.user):
            return qs
        return qs.filter(status=CollectionStatus.PUBLISHED)

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [permissions.AllowAny()]
        return [IsPlatformAdmin()]

    def _sync_ordered_poems(self, collection_obj: Collection, poem_ids: list[str]) -> None:
        CollectionPoem.objects.filter(collection=collection_obj).delete()
        existing_ids = set(Poem.objects.filter(poem_id__in=poem_ids).values_list("poem_id", flat=True))
        rows = [
            CollectionPoem(collection=collection_obj, poem_id=pid, position=idx)
            for idx, pid in enumerate(poem_ids)
            if pid in existing_ids
        ]
        if rows:
            CollectionPoem.objects.bulk_create(rows)

    def perform_create(self, serializer):
        now = timezone.now()
        col_id = serializer.validated_data.get("collection_id") or f"col_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
        author_id = serializer.validated_data.get("author_id") or self.request.user.pk
        author_pen_name = truncate_string(
            serializer.validated_data.get("author_pen_name") or getattr(self.request.user, "display_name", "Vivek Sinha"),
            100,
        )
        pub_date = serializer.validated_data.get("publication_date") or now.strftime("%Y-%m-%d")
        with transaction.atomic():
            instance = serializer.save(
                collection_id=col_id,
                author_id=author_id,
                author_pen_name=author_pen_name,
                publication_date=pub_date,
                created_at=now,
                updated_at=now,
            )
            self._sync_ordered_poems(instance, instance.poem_ids)
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)

    def perform_update(self, serializer):
        with transaction.atomic():
            instance = serializer.save(updated_at=timezone.now())
            self._sync_ordered_poems(instance, instance.poem_ids)
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)

    def perform_destroy(self, instance):
        instance.delete()
        cache.delete(PUBLIC_LIBRARY_CACHE_KEY)
