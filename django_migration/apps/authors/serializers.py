"""Author serializers separating public profiles from private PII applications."""
from __future__ import annotations

from rest_framework import serializers

from apps.core.utils import sanitize_username, truncate_string

from .models import ApprovalStatus, AuthorApplicationPrivate, AuthorProfile


class AuthorProfileSerializer(serializers.ModelSerializer):
    penName = serializers.CharField(source="pen_name", max_length=100)
    profileImage = serializers.CharField(
        source="profile_image", max_length=1000, required=False, allow_blank=True, default=""
    )
    socialLinks = serializers.JSONField(source="social_links", required=False, default=dict)
    approvalStatus = serializers.CharField(source="approval_status", read_only=True)
    isFeatured = serializers.BooleanField(source="is_featured", read_only=True)
    followerCount = serializers.IntegerField(source="follower_count", read_only=True)
    isDemo = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = AuthorProfile
        fields = (
            "uid",
            "penName",
            "username",
            "profileImage",
            "biography",
            "country",
            "language",
            "genres",
            "socialLinks",
            "website",
            "approvalStatus",
            "isFeatured",
            "followerCount",
            "isDemo",
            "createdAt",
            "updatedAt",
        )
        read_only_fields = ("uid", "approvalStatus", "isFeatured", "followerCount", "isDemo", "createdAt", "updatedAt")

    def get_isDemo(self, obj: AuthorProfile) -> bool:
        return False

    def validate_penName(self, value: str) -> str:
        return truncate_string(value, 100)

    def validate_username(self, value: str) -> str:
        return sanitize_username(value)

    def validate_biography(self, value: str) -> str:
        return truncate_string(value, 1200)

    def validate_language(self, value: str) -> str:
        cleaned = truncate_string(value, 40)
        return cleaned if len(cleaned) >= 2 else "English"

    def validate_genres(self, value: list[str]) -> list[str]:
        return [truncate_string(g, 60) for g in value[:8] if truncate_string(g, 60)]


class AuthorApplicationPrivateSerializer(serializers.ModelSerializer):
    """Strictly owner/admin only."""

    fullNamePrivate = serializers.CharField(source="full_name_private", max_length=120)
    emailPrivate = serializers.EmailField(source="email_private", max_length=254)
    penName = serializers.CharField(source="pen_name", max_length=100)
    agreedToPolicies = serializers.BooleanField(source="agreed_to_policies")
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = AuthorApplicationPrivate
        fields = (
            "uid",
            "fullNamePrivate",
            "emailPrivate",
            "penName",
            "agreedToPolicies",
            "status",
            "createdAt",
            "updatedAt",
        )
        read_only_fields = ("uid", "status", "createdAt", "updatedAt")


class AuthorApplicationSubmitSerializer(serializers.Serializer):
    """Atomic submission serializer matching `submitAuthorApplicationInDb()`."""

    fullNamePrivate = serializers.CharField(max_length=120)
    emailPrivate = serializers.EmailField(max_length=254)
    penName = serializers.CharField(max_length=100)
    username = serializers.CharField(max_length=40)
    profileImage = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")
    biography = serializers.CharField(max_length=1200, required=False, allow_blank=True, default="")
    country = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    language = serializers.CharField(max_length=40, required=False, default="English")
    genres = serializers.ListField(child=serializers.CharField(max_length=60), required=False, default=list)
    instagram = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    twitter = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    website = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    agreedToPolicies = serializers.BooleanField()

    def validate_agreedToPolicies(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError("You must agree to the publishing and copyright policies.")
        return value


class AuthorReviewDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=[ApprovalStatus.APPROVED, ApprovalStatus.REJECTED])
