from __future__ import annotations

from django.core.cache import cache
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.authors.models import AuthorProfile
from apps.core.permissions import IsActiveAuthenticated, IsPlatformAdmin, is_platform_admin
from apps.poetry.models import Poem

from .models import Comment, CommentStatus, Notification, ReadingHistory
from .serializers import CommentSerializer, NotificationSerializer, ReadingHistorySerializer
from .services import (
    add_comment,
    record_reading_history,
    toggle_bookmark,
    toggle_follow,
    toggle_like,
)


class ToggleBookmarkView(APIView):
    permission_classes = [IsActiveAuthenticated]

    def post(self, request, poem_id: str):
        poem = get_object_or_404(Poem, poem_id=poem_id)
        try:
            return Response(toggle_bookmark(request.user.pk, poem))
        except PermissionError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)


class ToggleLikeView(APIView):
    permission_classes = [IsActiveAuthenticated]

    def post(self, request, poem_id: str):
        poem = get_object_or_404(Poem, poem_id=poem_id)
        try:
            return Response(toggle_like(request.user.pk, request.user.display_name, poem))
        except PermissionError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)


class ToggleFollowView(APIView):
    permission_classes = [IsActiveAuthenticated]

    def post(self, request, author_uid: str):
        author = get_object_or_404(AuthorProfile, uid=author_uid)
        try:
            return Response(toggle_follow(request.user.pk, request.user.display_name, author))
        except PermissionError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)


class RecordHistoryView(APIView):
    permission_classes = [IsActiveAuthenticated]

    def post(self, request, poem_id: str):
        poem = get_object_or_404(Poem, poem_id=poem_id)
        entry = record_reading_history(request.user.pk, poem)
        return Response(ReadingHistorySerializer(entry).data, status=status.HTTP_201_CREATED)


class PoemCommentsView(APIView):
    """Public list of visible comments; authenticated creation; respects `commentsEnabled`."""

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [IsActiveAuthenticated()]

    def get(self, request, poem_id: str):
        qs = Comment.objects.filter(
            poem_id=poem_id, status=CommentStatus.VISIBLE, is_deleted=False
        ).order_by("-created_at")[:50]
        return Response(CommentSerializer(qs, many=True).data)

    def post(self, request, poem_id: str):
        poem = get_object_or_404(Poem, poem_id=poem_id)
        if not poem.comments_enabled:
            return Response(
                {"error": "Comments are disabled for this poem."},
                status=status.HTTP_403_FORBIDDEN,
            )
        content = str(request.data.get("content", "")).strip()
        if not content:
            return Response({"error": "Comment cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            comment = add_comment(poem, request.user.pk, request.user.display_name, content)
        except PermissionError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_403_FORBIDDEN)
        return Response(CommentSerializer(comment).data, status=status.HTTP_201_CREATED)


class CommentModerationViewSet(viewsets.GenericViewSet):
    queryset = Comment.objects.all()
    serializer_class = CommentSerializer
    permission_classes = [IsActiveAuthenticated]

    def destroy(self, request, pk=None):
        from django.utils import timezone
        from apps.authors.permissions import can_author_perform
        from apps.authors.services import log_author_audit, log_moderation_action

        comment = self.get_object()
        poem = Poem.objects.filter(poem_id=comment.poem_id).first()
        is_poem_owner = bool(
            poem and poem.author_id == request.user.pk and can_author_perform(request.user, "can_moderate_comments")
        )
        if comment.reader_id != request.user.pk and not is_platform_admin(request.user) and not is_poem_owner:
            return Response({"error": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        now = timezone.now()
        comment.is_deleted = True
        comment.deleted_at = now
        comment.deleted_by_id = str(request.user.pk)
        comment.status = CommentStatus.HIDDEN
        comment.updated_at = now
        comment.save(update_fields=["is_deleted", "deleted_at", "deleted_by_id", "status", "updated_at"])
        if poem:
            log_moderation_action(actor=request.user, action="comment_soft_delete", target_type="comment", target_id=comment.comment_id, target_reader_id=comment.reader_id, poem_id=comment.poem_id)
            log_author_audit(author_id=poem.author_id, actor=request.user, action="comment_soft_delete", resource_type="comment", resource_id=comment.comment_id)
        cache.delete("sv_public_library_v1")
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["patch"], url_path="status", permission_classes=[IsActiveAuthenticated])
    def set_status(self, request, pk=None):
        from apps.authors.permissions import can_author_perform

        comment = self.get_object()
        poem = Poem.objects.filter(poem_id=comment.poem_id).first()
        is_poem_owner = bool(
            poem and poem.author_id == request.user.pk and can_author_perform(request.user, "can_moderate_comments")
        )
        if not is_platform_admin(request.user) and not is_poem_owner:
            return Response({"error": "Permission denied."}, status=status.HTTP_403_FORBIDDEN)
        next_status = str(request.data.get("status", ""))
        if next_status not in {CommentStatus.VISIBLE, CommentStatus.HIDDEN}:
            return Response({"error": "Invalid status."}, status=status.HTTP_400_BAD_REQUEST)
        comment.status = next_status
        comment.save(update_fields=["status"])
        cache.delete("sv_public_library_v1")
        return Response(CommentSerializer(comment).data)


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    """Owner-only notifications + mark-read action."""

    serializer_class = NotificationSerializer
    permission_classes = [IsActiveAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(recipient_id=self.request.user.pk).order_by("-created_at")

    @action(detail=True, methods=["patch"], url_path="read")
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=["is_read"])
        return Response(NotificationSerializer(notif).data)
