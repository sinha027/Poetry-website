from django.contrib import admin

from .models import AuthorApplicationPrivate, AuthorProfile


@admin.register(AuthorProfile)
class AuthorProfileAdmin(admin.ModelAdmin):
    list_display = ("uid", "pen_name", "username", "approval_status", "is_featured", "follower_count")
    list_filter = ("approval_status", "is_featured", "language")
    search_fields = ("uid", "pen_name", "username")


@admin.register(AuthorApplicationPrivate)
class AuthorApplicationPrivateAdmin(admin.ModelAdmin):
    list_display = ("uid", "pen_name", "status", "agreed_to_policies", "created_at")
    list_filter = ("status", "agreed_to_policies")
    search_fields = ("uid", "pen_name", "email_private")
