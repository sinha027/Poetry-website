"""Firebase ID Token authentication backend for DRF.

Allows the existing React + Firebase Auth frontend to authenticate seamlessly
against Django during gradual cutover (`AUTH_MODE=both` or `firebase`) without
forcing existing readers to reset passwords or lose their UIDs.
"""
from __future__ import annotations

import logging
from typing import Any

from django.conf import settings
from django.utils import timezone
from rest_framework import authentication, exceptions

from apps.core.utils import sanitize_username, truncate_string

from .models import User, UserRole

logger = logging.getLogger(__name__)

_firebase_app_initialized = False


def _ensure_firebase_admin() -> bool:
    global _firebase_app_initialized
    if _firebase_app_initialized:
        return True
    try:
        import firebase_admin
        from firebase_admin import credentials

        if not firebase_admin._apps:
            cred_path = getattr(settings, "GOOGLE_APPLICATION_CREDENTIALS", None)
            if cred_path:
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred, {"projectId": settings.FIREBASE_PROJECT_ID})
            else:
                firebase_admin.initialize_app(options={"projectId": settings.FIREBASE_PROJECT_ID})
        _firebase_app_initialized = True
        return True
    except Exception as exc:  # pragma: no cover - requires live credentials
        logger.warning("Firebase Admin SDK not initialized: %s", exc)
        return False


def verify_firebase_id_token(id_token: str) -> dict[str, Any]:
    """Verify a Firebase ID token and return decoded claims."""
    if not _ensure_firebase_admin():
        raise exceptions.AuthenticationFailed("Firebase authentication verifier is unavailable.")
    try:
        from firebase_admin import auth as firebase_auth

        return firebase_auth.verify_id_token(id_token, check_revoked=True)
    except Exception as exc:  # pragma: no cover - requires live Firebase
        logger.info("Rejected invalid Firebase token: %s", exc)
        raise exceptions.AuthenticationFailed("Invalid or expired authentication token.") from exc


class FirebaseIDTokenAuthentication(authentication.BaseAuthentication):
    """Authenticate requests with `Authorization: Bearer <firebase-id-token>`."""

    keyword = "Bearer"

    def authenticate(self, request):
        auth_mode = getattr(settings, "AUTH_MODE", "both")
        if auth_mode == "session":
            return None

        header = authentication.get_authorization_header(request).decode("utf-8").strip()
        if not header:
            return None
        parts = header.split(" ", 1)
        if len(parts) != 2 or parts[0] != self.keyword:
            return None

        token = parts[1].strip()
        if not token:
            return None

        claims = verify_firebase_id_token(token)
        uid = str(claims.get("uid") or claims.get("sub") or "").strip()
        email = str(claims.get("email") or "").strip().lower()
        email_verified = bool(claims.get("email_verified", False))
        if not uid or not email:
            raise exceptions.AuthenticationFailed("Token missing required uid or email claims.")

        display_name = truncate_string(
            str(claims.get("name") or email.split("@")[0] or "Poetry Reader"),
            100,
        )
        picture = truncate_string(str(claims.get("picture") or ""), 1000)

        user, created = User.objects.get_or_create(
            uid=uid,
            defaults={
                "email": email,
                "email_verified": email_verified,
                "display_name": display_name,
                "username": sanitize_username(display_name),
                "profile_image": picture,
                "favorite_genres": ["Love", "Hope"],
                "is_public": True,
                "role": UserRole.READER,
                "created_at": timezone.now(),
                "updated_at": timezone.now(),
            },
        )
        if not created and user.email_verified != email_verified:
            user.email_verified = email_verified
            user.updated_at = timezone.now()
            user.save(update_fields=["email_verified", "updated_at"])

        if user.account_status == "suspended" or not user.is_active:
            raise exceptions.AuthenticationFailed("This account has been suspended.")

        return (user, claims)
