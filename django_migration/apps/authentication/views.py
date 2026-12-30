"""Authentication & User views mirroring `ensureUserProfile`, `updateReaderProfile`,
`checkIsAdminRecord`, and `adminToggleUserSuspension`."""
from __future__ import annotations

from django.utils import timezone
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.authors.models import AuthorProfile
from apps.authors.serializers import AuthorProfileSerializer
from apps.core.permissions import IsActiveAuthenticated, IsPlatformAdmin, is_platform_admin
from apps.engagement.models import Bookmark, Follow, Like, Notification, ReadingHistory
from apps.engagement.serializers import NotificationSerializer, ReadingHistorySerializer
from apps.poetry.models import Collection, Poem
from apps.poetry.serializers import CollectionSerializer, PoemSerializer

from .models import AccountStatus, User
from .serializers import UserProfileSerializer


class MeProfileView(generics.RetrieveUpdateAPIView):
    """GET/PATCH current authenticated user profile (`users/{uid}`)."""

    permission_classes = [IsActiveAuthenticated]
    serializer_class = UserProfileSerializer

    def get_object(self) -> User:
        return self.request.user

    def perform_update(self, serializer):
        serializer.save(updated_at=timezone.now())


class MeIsAdminView(APIView):
    """Parity with `checkIsAdminRecord(uid)`."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"isAdmin": is_platform_admin(request.user)})


class MeActivityView(APIView):
    """Exact parity with `fetchUserActivity(uid, includeAuthorStudio)`."""

    permission_classes = [IsActiveAuthenticated]

    def get(self, request):
        uid = request.user.pk
        include_studio = str(request.query_params.get("includeAuthorStudio", "")).lower() in {
            "1",
            "true",
            "yes",
        }
        bookmarks = list(
            Bookmark.objects.filter(reader_id=uid).values_list("poem_id", flat=True)[:100]
        )
        likes = list(Like.objects.filter(reader_id=uid).values_list("poem_id", flat=True)[:100])
        follows = list(
            Follow.objects.filter(reader_id=uid).values_list("author_id", flat=True)[:100]
        )
        history = ReadingHistory.objects.filter(reader_id=uid).order_by("-last_read_at")[:60]
        notifications = Notification.objects.filter(recipient_id=uid).order_by("-created_at")[:40]
        author_profile = AuthorProfile.objects.filter(uid=uid).first()

        author_poems = []
        author_collections = []
        if include_studio:
            author_poems = PoemSerializer(
                Poem.objects.filter(author_id=uid)[:100], many=True
            ).data
            author_collections = CollectionSerializer(
                Collection.objects.filter(author_id=uid)[:40], many=True
            ).data

        return Response(
            {
                "bookmarks": bookmarks,
                "likes": likes,
                "follows": follows,
                "history": ReadingHistorySerializer(history, many=True).data,
                "notifications": NotificationSerializer(notifications, many=True).data,
                "authorProfile": AuthorProfileSerializer(author_profile).data if author_profile else None,
                "authorPoems": author_poems,
                "authorCollections": author_collections,
            }
        )


class AdminUserViewSet(viewsets.ReadOnlyModelViewSet):
    """Admin-only user directory + suspension toggle."""

    queryset = User.objects.all()
    serializer_class = UserProfileSerializer
    permission_classes = [IsPlatformAdmin]
    search_fields = ("uid", "email", "display_name", "username")
    filterset_fields = ("role", "account_status")

    @action(detail=True, methods=["patch"], url_path="suspension")
    def toggle_suspension(self, request, pk=None):
        target = self.get_object()
        next_status = str(request.data.get("accountStatus", "")).strip()
        if next_status not in {AccountStatus.ACTIVE, AccountStatus.SUSPENDED}:
            return Response(
                {"error": "accountStatus must be 'active' or 'suspended'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        target.account_status = next_status
        target.is_active = next_status == AccountStatus.ACTIVE
        target.updated_at = timezone.now()
        target.save(update_fields=["account_status", "is_active", "updated_at"])
        return Response(UserProfileSerializer(target).data)
