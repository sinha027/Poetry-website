from django.contrib import admin

from .models import AdminRecord, SiteSettings


@admin.register(AdminRecord)
class AdminRecordAdmin(admin.ModelAdmin):
    list_display = ("uid", "email", "role", "created_at")
    search_fields = ("uid", "email")


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    list_display = ("setting_id", "author_name", "about_heading", "updated_at")
    search_fields = ("author_name", "about_heading")
