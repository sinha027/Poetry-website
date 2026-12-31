from django.contrib import admin

from .models import (
    AuthorApplicationPrivate,
    AuthorNotificationPreference,
    AuthorPermissions,
    AuthorProfile,
)


@admin.register(AuthorProfile)
class AuthorProfileAdmin(admin.ModelAdmin):
    list_display = ("uid", "pen_name", "username", "approval_status", "is_featured", "is_public", "follower_count")
    list_filter = ("approval_status", "is_featured", "is_public", "language")
    search_fields = ("uid", "pen_name", "username")


@admin.register(AuthorApplicationPrivate)
class AuthorApplicationPrivateAdmin(admin.ModelAdmin):
    list_display = ("uid", "pen_name", "status", "agreed_to_policies", "created_at")
    list_filter = ("status", "agreed_to_policies")
    search_fields = ("uid", "pen_name", "email_private")


@admin.register(AuthorPermissions)
class AuthorPermissionsAdmin(admin.ModelAdmin):
    list_display = (
        "author",
        "can_moderate_comments",
        "can_restrict_readers",
        "can_suspend_readers",
        "can_deactivate_readers",
        "can_reinstate_readers",
        "can_export_analytics",
        "max_suspension_days",
    )
    list_filter = ("can_suspend_readers", "can_deactivate_readers", "can_reinstate_readers", "can_export_analytics")


@admin.register(AuthorNotificationPreference)
class AuthorNotificationPreferenceAdmin(admin.ModelAdmin):
    list_display = ("author", "frequency", "aggregate_repetitive", "notify_likes", "notify_comments", "notify_follows")
    list_filter = ("frequency", "aggregate_repetitive")
