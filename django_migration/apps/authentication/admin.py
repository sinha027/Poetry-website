from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ("-created_at",)
    list_display = ("uid", "email", "display_name", "username", "role", "account_status", "email_verified")
    list_filter = ("role", "account_status", "email_verified", "is_public")
    search_fields = ("uid", "email", "display_name", "username")
    fieldsets = (
        ("Identity", {"fields": ("uid", "email", "password", "email_verified")}),
        ("Profile", {"fields": ("display_name", "username", "profile_image", "bio", "favorite_genres", "is_public")}),
        ("Access & Status", {"fields": ("role", "account_status", "is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Timestamps", {"fields": ("created_at", "updated_at", "last_login")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("uid", "email", "display_name", "role", "password1", "password2"),
            },
        ),
    )
    readonly_fields = ("last_login",)
