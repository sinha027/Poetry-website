"""Role-based author permission helpers enforced strictly on the Django backend.

Authors may ONLY access their own poems, collections, comments, analytics,
and reader interactions. Elevated moderation powers (temporary suspension,
account deactivation, reinstatement) require explicit opt-in flags granted
by a platform administrator via `AuthorPermissions`.
"""
from __future__ import annotations

from django.db.models import Q
from django.utils import timezone
from rest_framework.permissions import BasePermission

from apps.core.permissions import is_platform_admin
from apps.moderation.models import AuthorReaderRestriction, RestrictionStatus, RestrictionType

from .models import ApprovalStatus, AuthorNotificationPreference, AuthorPermissions, AuthorProfile


def get_approved_author_profile(user) -> AuthorProfile | None:
    """Return the user's approved AuthorProfile, or create/fetch for platform admins."""
    if not user or not getattr(user, "is_authenticated", False):
        return None
    if getattr(user, "account_status", "active") == "suspended":
        return None
    profile = AuthorProfile.objects.filter(uid=user.pk).first()
    if profile and profile.approval_status == ApprovalStatus.APPROVED:
        return profile
    if is_platform_admin(user):
        if profile is None:
            profile = AuthorProfile.objects.create(
                uid=user.pk,
                user=user,
                pen_name=getattr(user, "display_name", "Author") or "Author",
                username=getattr(user, "username", "author") or "author",
                approval_status=ApprovalStatus.APPROVED,
            )
        return profile
    return None


def is_approved_author(user) -> bool:
    return get_approved_author_profile(user) is not None


def get_author_permissions(author: AuthorProfile) -> AuthorPermissions:
    perms, _ = AuthorPermissions.objects.get_or_create(author=author)
    return perms


def get_author_notification_prefs(author: AuthorProfile) -> AuthorNotificationPreference:
    prefs, _ = AuthorNotificationPreference.objects.get_or_create(author=author)
    return prefs


def can_author_perform(user, capability: str, author: AuthorProfile | None = None) -> bool:
    """Check whether `user` holds `capability` on their own AuthorProfile.

    Platform admins always hold full oversight permissions.
    """
    if is_platform_admin(user):
        return True
    resolved = author or get_approved_author_profile(user)
    if resolved is None or str(resolved.uid) != str(getattr(user, "pk", "")):
        return False
    perms = get_author_permissions(resolved)
    return bool(getattr(perms, capability, False))


def get_active_reader_restriction(
    author_id: str,
    reader_id: str,
    restriction_types: tuple[str, ...] | None = None,
) -> AuthorReaderRestriction | None:
    """Return active non-expired restriction placed by `author_id` on `reader_id`."""
    if not author_id or not reader_id:
        return None
    now = timezone.now()
    qs = AuthorReaderRestriction.objects.filter(
        author_id=author_id,
        reader_id=reader_id,
        status=RestrictionStatus.ACTIVE,
    ).filter(Q(expires_at__isnull=True) | Q(expires_at__gt=now))
    if restriction_types:
        qs = qs.filter(restriction_type__in=restriction_types)
    return qs.order_by("-created_at").first()


def is_reader_blocked_from_commenting(author_id: str, reader_id: str) -> bool:
    return (
        get_active_reader_restriction(
            author_id,
            reader_id,
            (
                RestrictionType.BLOCK_COMMENTS,
                RestrictionType.RESTRICT_ALL,
                RestrictionType.TEMP_SUSPEND,
                RestrictionType.DEACTIVATE,
            ),
        )
        is not None
    )


def is_reader_restricted_from_interacting(author_id: str, reader_id: str) -> bool:
    return (
        get_active_reader_restriction(
            author_id,
            reader_id,
            (
                RestrictionType.RESTRICT_ALL,
                RestrictionType.TEMP_SUSPEND,
                RestrictionType.DEACTIVATE,
            ),
        )
        is not None
    )


class IsApprovedAuthor(BasePermission):
    """DRF permission allowing only approved authors (or platform admins)."""

    message = "Approved author access is required."

    def has_permission(self, request, view) -> bool:
        return is_approved_author(request.user)
