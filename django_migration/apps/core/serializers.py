"""Core serializers returning exact camelCase keys expected by the React frontend."""
from __future__ import annotations

from rest_framework import serializers

from apps.core.utils import truncate_string

from .models import AdminRecord, SiteSettings


class AdminRecordSerializer(serializers.ModelSerializer):
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = AdminRecord
        fields = ("uid", "email", "role", "note", "createdAt")


class SiteSettingsSerializer(serializers.ModelSerializer):
    authorName = serializers.CharField(source="author_name", max_length=120)
    authorSubtitle = serializers.CharField(
        source="author_subtitle", max_length=200, required=False, allow_blank=True, default=""
    )
    aboutHeading = serializers.CharField(
        source="about_heading", max_length=140, required=False, default="About the Author"
    )
    aboutBio = serializers.CharField(source="about_bio", max_length=4000)
    bookBrief = serializers.CharField(source="book_brief", max_length=1000)
    linkedinUrl = serializers.CharField(
        source="linkedin_url", max_length=400, required=False, allow_blank=True, default=""
    )
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = SiteSettings
        fields = (
            "authorName",
            "authorSubtitle",
            "aboutHeading",
            "aboutBio",
            "bookBrief",
            "linkedinUrl",
            "updatedAt",
        )

    def validate_aboutBio(self, value: str) -> str:
        cleaned = truncate_string(value, 3000)
        if len(cleaned) < 10:
            raise serializers.ValidationError("About Me biography must be at least 10 characters long.")
        return cleaned

    def validate_bookBrief(self, value: str) -> str:
        cleaned = truncate_string(value, 800)
        if len(cleaned) < 5:
            raise serializers.ValidationError("Footer Book Note must be at least 5 characters long.")
        return cleaned

    def validate_authorName(self, value: str) -> str:
        return truncate_string(value, 120) or "Vivek Sinha"

    def validate_aboutHeading(self, value: str) -> str:
        return truncate_string(value, 120) or "About the Author"
