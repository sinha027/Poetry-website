from __future__ import annotations

from rest_framework import serializers

from apps.core.utils import truncate_string

from .models import ContactMessage, NewsletterSubscriber, Report


class ReportSerializer(serializers.ModelSerializer):
    reportId = serializers.CharField(source="report_id", read_only=True)
    reporterId = serializers.CharField(source="reporter_id", read_only=True)
    contentType = serializers.CharField(source="content_type")
    contentId = serializers.CharField(source="content_id", max_length=128)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Report
        fields = ("reportId", "reporterId", "contentType", "contentId", "reason", "status", "createdAt")
        read_only_fields = ("reportId", "reporterId", "status", "createdAt")

    def validate_reason(self, value: str) -> str:
        return truncate_string(value, 600)


class NewsletterSubscriberSerializer(serializers.ModelSerializer):
    subscriberId = serializers.CharField(source="subscriber_id", read_only=True)
    subscribedAt = serializers.DateTimeField(source="subscribed_at", read_only=True)

    class Meta:
        model = NewsletterSubscriber
        fields = ("subscriberId", "email", "subscribedAt")
        read_only_fields = ("subscriberId", "subscribedAt")

    def validate_email(self, value: str) -> str:
        return truncate_string(value.lower(), 254)


class ContactMessageSerializer(serializers.ModelSerializer):
    messageId = serializers.CharField(source="message_id", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = ContactMessage
        fields = ("messageId", "name", "email", "subject", "message", "createdAt")
        read_only_fields = ("messageId", "createdAt")

    def validate_name(self, value: str) -> str:
        return truncate_string(value, 120)

    def validate_subject(self, value: str) -> str:
        return truncate_string(value, 160)

    def validate_message(self, value: str) -> str:
        return truncate_string(value, 2500)
