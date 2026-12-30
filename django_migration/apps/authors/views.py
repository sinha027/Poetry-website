"""Author views matching `submitAuthorApplicationInDb`, `updateAuthorProfileInDb`,
`adminReviewAuthorApplication`, and `adminToggleFeaturedAuthor`."""
from __future__ import annotations

import time

from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.authentication.models import User, UserRole
from apps.core.permissions import IsActiveAuthenticated, IsOwnerOrAdmin, IsPlatformAdmin, is_platform_admin
from apps.core.utils import sanitize_username, truncate_string
from apps.engagement.models import Notification, NotificationType

from .models import ApprovalStatus, AuthorApplicationPrivate, AuthorProfile
from .serializers import (
    AuthorApplicationPrivateSerializer,
    AuthorApplicationSubmitSerializer,
    AuthorProfileSerializer,
    AuthorReviewDecisionSerializer,
)


class AuthorProfileViewSet(viewsets.ModelViewSet):
    """Public approved author listing + owner self-edit + admin review/featured actions."""

    serializer_class = AuthorProfileSerializer
    owner_field = "uid"
    filterset_fields = ("approval_status", "is_featured", "language")
    search_fields = ("pen_name", "username", "biography", "country")
    ordering_fields = ("follower_count", "pen_name", "created_at")

    def get_queryset(self):
        user = self.request.user
        if is_platform_admin(user):
            return AuthorProfile.objects.all()
        qs = AuthorProfile.objects.filter(approval_status=ApprovalStatus.APPROVED)
        if user and user.is_authenticated:
            qs = qs | AuthorProfile.objects.filter(uid=user.pk)
        return qs.distinct()

    def get_permissions(self):
        if self.action in {"list", "retrieve"}:
            return [permissions.AllowAny()]
        if self.action in {"apply"}:
            return [IsActiveAuthenticated()]
        if self.action in {"review", "featured"}:
            return [IsPlatformAdmin()]
        return [IsActiveAuthenticated(), IsOwnerOrAdmin()]

    @action(detail=False, methods=["post"], url_path="apply")
    def apply(self, request):
        """Atomic write to both `authorProfiles/{uid}` and private `authorApplications/{uid}`."""
        serializer = AuthorApplicationSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        uid = request.user.pk
        now = timezone.now()

        with transaction.atomic():
            profile, _ = AuthorProfile.objects.update_or_create(
                uid=uid,
                defaults={
                    "user": request.user,
                    "pen_name": truncate_string(data["penName"], 100),
                    "username": sanitize_username(data["username"]),
                    "profile_image": truncate_string(data.get("profileImage", ""), 1000),
                    "biography": truncate_string(data.get("biography", ""), 1200),
                    "country": truncate_string(data.get("country", ""), 80),
                    "language": truncate_string(data.get("language") or "English", 40) or "English",
                    "genres": data.get("genres", [])[:8],
                    "social_links": {
                        "instagram": truncate_string(data.get("instagram", ""), 120),
                        "twitter": truncate_string(data.get("twitter", ""), 120),
                    },
                    "website": truncate_string(data.get("website", ""), 300),
                    "approval_status": ApprovalStatus.PENDING,
                    "is_featured": False,
                    "follower_count": 0,
                    "updated_at": now,
                },
            )
            AuthorApplicationPrivate.objects.update_or_create(
                uid=uid,
                defaults={
                    "user": request.user,
                    "full_name_private": truncate_string(data["fullNamePrivate"], 120),
                    "email_private": truncate_string(data["emailPrivate"], 254),
                    "pen_name": truncate_string(data["penName"], 100),
                    "agreed_to_policies": True,
                    "status": ApprovalStatus.PENDING,
                    "updated_at": now,
                },
            )
        return Response(AuthorProfileSerializer(profile).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["patch"], url_path="review")
    def review(self, request, pk=None):
        """Atomic admin decision matching `adminReviewAuthorApplication()`."""
        author = self.get_object()
        serializer = AuthorReviewDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        decision = serializer.validated_data["decision"]
        now = timezone.now()

        with transaction.atomic():
            author.approval_status = decision
            author.updated_at = now
            author.save(update_fields=["approval_status", "updated_at"])

            AuthorApplicationPrivate.objects.filter(uid=author.uid).update(
                status=decision, updated_at=now
            )
            if decision == ApprovalStatus.APPROVED:
                User.objects.filter(uid=author.uid).update(role=UserRole.AUTHOR, updated_at=now)

            notif_id = f"approval_{author.uid}_{int(time.time() * 1000)}"
            message = (
                "Your author studio application has been approved. You may now publish poems and collections."
                if decision == ApprovalStatus.APPROVED
                else "Your author application was not approved at this time. Please review our publishing guidelines."
            )
            Notification.objects.create(
                notification_id=notif_id,
                recipient_id=author.uid,
                type=NotificationType.AUTHOR_APPROVAL,
                message=message,
                related_id=author.uid,
                is_read=False,
                created_at=now,
            )

        cache.delete("sv_public_library_v1")
        return Response(AuthorProfileSerializer(author).data)

    @action(detail=True, methods=["patch"], url_path="featured")
    def featured(self, request, pk=None):
        author = self.get_object()
        is_featured = bool(request.data.get("isFeatured", False))
        author.is_featured = is_featured
        author.updated_at = timezone.now()
        author.save(update_fields=["is_featured", "updated_at"])
        cache.delete("sv_public_library_v1")
        return Response(AuthorProfileSerializer(author).data)


class AuthorApplicationPrivateViewSet(viewsets.ReadOnlyModelViewSet):
    """Strictly owner/admin access to private PII author applications."""

    serializer_class = AuthorApplicationPrivateSerializer
    permission_classes = [IsActiveAuthenticated]

    def get_queryset(self):
        if is_platform_admin(self.request.user):
            return AuthorApplicationPrivate.objects.all()
        return AuthorApplicationPrivate.objects.filter(uid=self.request.user.pk)
