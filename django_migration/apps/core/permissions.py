"""Role-based access permissions mirroring `firestore.rules` verbatim."""
from __future__ import annotations

from django.conf import settings
from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import AdminRecord


def is_platform_admin(user) -> bool:
    """Equivalent to Firestore `isAdmin()`:
    - Authenticated & active user
    - Either verified bootstrap admin email (`viveksinha8961@gmail.com`)
      OR explicit record in `admins/{uid}` (`AdminRecord`).
    - Also accepts Django `is_superuser` for local management/admin UI.
    """
    if not user or not getattr(user, "is_authenticated", False):
        return False
    if getattr(user, "account_status", "active") == "suspended":
        return False
    if getattr(user, "is_superuser", False):
        return True
    bootstrap_email = getattr(settings, "BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
    user_email = (getattr(user, "email", "") or "").strip().lower()
    email_verified = bool(getattr(user, "email_verified", False))
    if bootstrap_email and user_email == bootstrap_email and email_verified:
        return True
    if getattr(user, "role", "") == "admin":
        return True
    return AdminRecord.objects.filter(uid=user.pk).exists()


class IsPlatformAdmin(BasePermission):
    """Allow access only to platform maker/admin records."""

    def has_permission(self, request, view) -> bool:
        return is_platform_admin(request.user)


class IsPlatformAdminOrReadOnly(BasePermission):
    """Public read, admin-only mutations."""

    def has_permission(self, request, view) -> bool:
        if request.method in SAFE_METHODS:
            return True
        return is_platform_admin(request.user)


class IsOwnerOrAdmin(BasePermission):
    """Object-level ownership check matching `isOwner(uid) || isAdmin()`."""

    owner_field = "uid"

    def has_object_permission(self, request, view, obj) -> bool:
        if is_platform_admin(request.user):
            return True
        if not request.user or not request.user.is_authenticated:
            return False
        field = getattr(view, "owner_field", self.owner_field)
        owner = getattr(obj, field, None)
        if owner is None:
            return False
        owner_id = owner.pk if hasattr(owner, "pk") else owner
        return str(owner_id) == str(request.user.pk)


class IsActiveAuthenticated(BasePermission):
    """Rejects suspended accounts on authenticated mutations."""

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, "account_status", "active") != "suspended"
        )
