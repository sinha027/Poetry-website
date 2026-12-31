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


class RestrictionType(models.TextChoices):
    BLOCK_COMMENTS = "block_comments", "Block Comments"
    RESTRICT_ALL = "restrict_all", "Restrict All Interactions"
    TEMP_SUSPEND = "temp_suspend", "Temporary Suspension"
    DEACTIVATE = "deactivate", "Account Deactivation"


class RestrictionStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    LIFTED = "lifted", "Lifted"
    EXPIRED = "expired", "Expired"
    APPEALED = "appealed", "Under Appeal"


class ModerationRequestType(models.TextChoices):
    READER_REPORT = "reader_report", "Report Reader"
    COMMENT_REPORT = "comment_report", "Report Comment"
    ACCOUNT_REVIEW = "account_review", "Platform Account Review"
    SUSPENSION_REQUEST = "suspension_request", "Suspension Request"
    DEACTIVATION_REQUEST = "deactivation_request", "Deactivation Request"
    APPEAL = "appeal", "Restriction Appeal"


class ModerationRequestStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    UNDER_REVIEW = "under_review", "Under Review"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    RESOLVED = "resolved", "Resolved"


class AuthorReaderRestriction(models.Model):
    """Per-author reader interaction restriction or admin-authorized suspension."""

    restriction_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="restrictionId",
    )
    author_id = models.CharField(max_length=128, db_column="authorId", db_index=True)
    reader_id = models.CharField(max_length=128, db_column="readerId", db_index=True)
    restriction_type = models.CharField(
        max_length=24,
        choices=RestrictionType.choices,
        default=RestrictionType.BLOCK_COMMENTS,
        db_column="restrictionType",
    )
    reason = models.TextField(max_length=800, validators=[MinLengthValidator(5)])
    status = models.CharField(
        max_length=16,
        choices=RestrictionStatus.choices,
        default=RestrictionStatus.ACTIVE,
        db_index=True,
    )
    expires_at = models.DateTimeField(null=True, blank=True, db_column="expiresAt")
    created_by_id = models.CharField(max_length=128, db_column="createdById")
    lifted_by_id = models.CharField(max_length=128, blank=True, default="", db_column="liftedById")
    lifted_at = models.DateTimeField(null=True, blank=True, db_column="liftedAt")
    appeal_text = models.TextField(max_length=1000, blank=True, default="", db_column="appealText")
    appealed_at = models.DateTimeField(null=True, blank=True, db_column="appealedAt")
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    class Meta:
        db_table = "sv_author_reader_restrictions"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["author_id", "reader_id", "status"], name="idx_restr_auth_read_st"),
        ]

    def __str__(self) -> str:
        return f"Restriction<{self.author_id}->{self.reader_id}:{self.restriction_type}>"


class ModerationRequest(models.Model):
    """Formal escalation requests submitted by authors (or appeals by readers)."""

    request_id = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        db_column="requestId",
    )
    author_id = models.CharField(max_length=128, db_column="authorId", db_index=True)
    target_reader_id = models.CharField(max_length=128, blank=True, default="", db_column="targetReaderId", db_index=True)
    target_comment_id = models.CharField(max_length=128, blank=True, default="", db_column="targetCommentId")
    target_poem_id = models.CharField(max_length=128, blank=True, default="", db_column="targetPoemId")
    request_type = models.CharField(
        max_length=28,
        choices=ModerationRequestType.choices,
        default=ModerationRequestType.READER_REPORT,
        db_column="requestType",
    )
    reason = models.TextField(max_length=1200, validators=[MinLengthValidator(5)])
    status = models.CharField(
        max_length=16,
        choices=ModerationRequestStatus.choices,
        default=ModerationRequestStatus.PENDING,
        db_index=True,
    )
    admin_notes = models.TextField(max_length=1000, blank=True, default="", db_column="adminNotes")
    reviewed_by_id = models.CharField(max_length=128, blank=True, default="", db_column="reviewedById")
    reviewed_at = models.DateTimeField(null=True, blank=True, db_column="reviewedAt")
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    class Meta:
        db_table = "sv_moderation_requests"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["author_id", "status"], name="idx_modreq_auth_status"),
        ]

    def __str__(self) -> str:
        return f"ModReq<{self.request_id}:{self.request_type}:{self.status}>"


class ModerationAction(models.Model):
    """Immutable log of moderation decisions performed by authors or admins."""

    action_id = models.CharField(primary_key=True, max_length=128, db_column="actionId")
    actor_id = models.CharField(max_length=128, db_column="actorId", db_index=True)
    actor_role = models.CharField(max_length=24, default="author", db_column="actorRole")
    action = models.CharField(max_length=48, db_index=True)
    target_type = models.CharField(max_length=32, db_column="targetType")
    target_id = models.CharField(max_length=128, db_column="targetId", db_index=True)
    target_reader_id = models.CharField(max_length=128, blank=True, default="", db_column="targetReaderId")
    poem_id = models.CharField(max_length=128, blank=True, default="", db_column="poemId")
    reason = models.TextField(max_length=800, blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)

    class Meta:
        db_table = "sv_moderation_actions"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"ModAction<{self.action}:{self.target_type}/{self.target_id}>"


class AuthorAuditLog(models.Model):
    """Immutable audit trail for every sensitive author command center action."""

    log_id = models.CharField(primary_key=True, max_length=128, db_column="logId")
    author_id = models.CharField(max_length=128, db_column="authorId", db_index=True)
    actor_id = models.CharField(max_length=128, db_column="actorId", db_index=True)
    actor_role = models.CharField(max_length=24, default="author", db_column="actorRole")
    action = models.CharField(max_length=64, db_index=True)
    resource_type = models.CharField(max_length=32, db_column="resourceType")
    resource_id = models.CharField(max_length=128, db_column="resourceId")
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt", db_index=True)

    class Meta:
        db_table = "sv_author_audit_logs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["author_id", "-created_at"], name="idx_audit_author_dt"),
        ]

    def __str__(self) -> str:
        return f"Audit<{self.action}:{self.resource_type}/{self.resource_id}>"

