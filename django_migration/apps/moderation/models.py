"""Moderation & intake models mapping `reports`, `newsletterSubscribers`, `contactMessages`."""
from __future__ import annotations

from django.core.validators import MinLengthValidator
from django.db import models
from django.utils import timezone

from apps.core.validators import id_validator


class ReportContentType(models.TextChoices):
    POEM = "poem", "Poem"
    COMMENT = "comment", "Comment"
    AUTHOR = "author", "Author"


class ReportStatus(models.TextChoices):
    OPEN = "open", "Open"
    REVIEWED = "reviewed", "Reviewed"
    RESOLVED = "resolved", "Resolved"
    DISMISSED = "dismissed", "Dismissed"


class Report(models.Model):
    """Firestore collection: `reports/{reportId}`."""

    report_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="reportId",
    )
    reporter_id = models.CharField(max_length=128, db_column="reporterId", db_index=True)
    content_type = models.CharField(
        max_length=16,
        choices=ReportContentType.choices,
        default=ReportContentType.POEM,
        db_column="contentType",
    )
    content_id = models.CharField(max_length=128, db_column="contentId", db_index=True)
    reason = models.TextField(max_length=600, validators=[MinLengthValidator(1)])
    status = models.CharField(
        max_length=16,
        choices=ReportStatus.choices,
        default=ReportStatus.OPEN,
        db_index=True,
    )
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")

    class Meta:
        db_table = "sv_reports"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Report<{self.report_id}: {self.content_type}/{self.content_id}>"


class NewsletterSubscriber(models.Model):
    """Firestore collection: `newsletterSubscribers/{subscriberId}` (admin-read PII)."""

    subscriber_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="subscriberId",
    )
    email = models.EmailField(max_length=254, db_index=True)
    subscribed_at = models.DateTimeField(default=timezone.now, db_column="subscribedAt")

    class Meta:
        db_table = "sv_newsletter_subscribers"
        ordering = ["-subscribed_at"]

    def __str__(self) -> str:
        return self.email


class ContactMessage(models.Model):
    """Firestore collection: `contactMessages/{messageId}` (admin-read PII)."""

    message_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="messageId",
    )
    name = models.CharField(max_length=120, validators=[MinLengthValidator(1)])
    email = models.EmailField(max_length=254)
    subject = models.CharField(max_length=160, validators=[MinLengthValidator(1)])
    message = models.TextField(max_length=2500, validators=[MinLengthValidator(1)])
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")

    class Meta:
        db_table = "sv_contact_messages"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.subject} <{self.email}>"
