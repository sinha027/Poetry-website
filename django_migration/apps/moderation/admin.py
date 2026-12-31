from django.contrib import admin

from .models import (
    AuthorAuditLog,
    AuthorReaderRestriction,
    ContactMessage,
    ModerationAction,
    ModerationRequest,
    NewsletterSubscriber,
    Report,
)


@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ("report_id", "content_type", "content_id", "reporter_id", "status", "created_at")
    list_filter = ("status", "content_type")
    search_fields = ("report_id", "content_id", "reporter_id", "reason")


@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(admin.ModelAdmin):
    list_display = ("subscriber_id", "email", "subscribed_at")
    search_fields = ("email",)


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ("message_id", "name", "email", "subject", "created_at")
    search_fields = ("name", "email", "subject", "message")


@admin.register(AuthorReaderRestriction)
class AuthorReaderRestrictionAdmin(admin.ModelAdmin):
    list_display = ("restriction_id", "author_id", "reader_id", "restriction_type", "status", "expires_at", "created_at")
    list_filter = ("restriction_type", "status")
    search_fields = ("author_id", "reader_id", "reason")


@admin.register(ModerationRequest)
class ModerationRequestAdmin(admin.ModelAdmin):
    list_display = ("request_id", "author_id", "target_reader_id", "request_type", "status", "created_at")
    list_filter = ("request_type", "status")
    search_fields = ("author_id", "target_reader_id", "reason")


@admin.register(ModerationAction)
class ModerationActionAdmin(admin.ModelAdmin):
    list_display = ("action_id", "actor_role", "action", "target_type", "target_id", "created_at")
    list_filter = ("actor_role", "action", "target_type")
    search_fields = ("actor_id", "target_id", "target_reader_id", "reason")
    readonly_fields = ("action_id", "actor_id", "actor_role", "action", "target_type", "target_id", "target_reader_id", "poem_id", "reason", "metadata", "created_at")


@admin.register(AuthorAuditLog)
class AuthorAuditLogAdmin(admin.ModelAdmin):
    list_display = ("log_id", "author_id", "actor_role", "action", "resource_type", "resource_id", "created_at")
    list_filter = ("actor_role", "action", "resource_type")
    search_fields = ("author_id", "actor_id", "resource_id", "action")
    readonly_fields = ("log_id", "author_id", "actor_id", "actor_role", "action", "resource_type", "resource_id", "details", "created_at")
