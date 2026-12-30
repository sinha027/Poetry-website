from django.contrib import admin

from .models import ContactMessage, NewsletterSubscriber, Report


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
