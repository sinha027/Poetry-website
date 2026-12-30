"""User & authentication serializers (strict PII isolation)."""
from __future__ import annotations

from rest_framework import serializers

from apps.core.utils import sanitize_username, truncate_string

from .models import User


class UserProfileSerializer(serializers.ModelSerializer):
    """Owner/admin representation of `users/{uid}`."""

    displayName = serializers.CharField(source="display_name", max_length=100)
    profileImage = serializers.CharField(
        source="profile_image", max_length=1000, required=False, allow_blank=True, default=""
    )
    favoriteGenres = serializers.ListField(
        source="favorite_genres",
        child=serializers.CharField(max_length=60),
        required=False,
        default=list,
    )
    isPublic = serializers.BooleanField(source="is_public", required=False, default=True)
    accountStatus = serializers.CharField(source="account_status", read_only=True)
    emailVerified = serializers.BooleanField(source="email_verified", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = User
        fields = (
            "uid",
            "email",
            "emailVerified",
            "displayName",
            "username",
            "profileImage",
            "bio",
            "favoriteGenres",
            "isPublic",
            "role",
            "accountStatus",
            "createdAt",
            "updatedAt",
        )
        read_only_fields = ("uid", "email", "role", "accountStatus", "emailVerified", "createdAt", "updatedAt")

    def validate_displayName(self, value: str) -> str:
        return truncate_string(value, 100) or "Poetry Reader"

    def validate_username(self, value: str) -> str:
        return sanitize_username(value)

    def validate_bio(self, value: str) -> str:
        return truncate_string(value, 500)

    def validate_favoriteGenres(self, value: list[str]) -> list[str]:
        return [truncate_string(v, 60) for v in value[:12] if truncate_string(v, 60)]
