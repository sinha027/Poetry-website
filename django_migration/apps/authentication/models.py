"""Custom User model mapping Firestore collection `users/{uid}`.

Preserves exact Firebase string `uid` as the primary key so every foreign key
across authors, poetry, engagement, moderation, and notifications matches the
original Firestore document IDs with zero loss.
"""
from __future__ import annotations

import uuid

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.utils import timezone

from apps.core.utils import sanitize_username, truncate_string
from apps.core.validators import id_validator, username_validator


class UserRole(models.TextChoices):
    READER = "reader", "Reader"
    AUTHOR = "author", "Author"
    ADMIN = "admin", "Admin"


class AccountStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    SUSPENDED = "suspended", "Suspended"


class UserManager(BaseUserManager):
    """Manager accepting optional explicit Firebase UIDs for lossless migration."""

    def create_user(
        self,
        email: str,
        password: str | None = None,
        uid: str | None = None,
        **extra_fields,
    ):
        if not email:
            raise ValueError("Users must have an email address.")
        email_clean = self.normalize_email(email).lower()
        resolved_uid = uid or f"usr_{uuid.uuid4().hex[:20]}"
        display_name = truncate_string(extra_fields.pop("display_name", "") or email_clean.split("@")[0], 100)
        username = sanitize_username(extra_fields.pop("username", "") or display_name)
        user = self.model(
            uid=resolved_uid,
            email=email_clean,
            display_name=display_name,
            username=username,
            **extra_fields,
        )
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email: str, password: str, **extra_fields):
        extra_fields.setdefault("role", UserRole.ADMIN)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("email_verified", True)
        return self.create_user(email=email, password=password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    """Firestore collection: `users/{uid}` (strict PII: owner/admin only)."""

    uid = models.CharField(
        primary_key=True,
        max_length=128,
        validators=[id_validator],
        help_text="Original Firebase Auth UID.",
    )
    email = models.EmailField(max_length=254, unique=True)
    email_verified = models.BooleanField(default=False, db_column="emailVerified")
    display_name = models.CharField(max_length=100, db_column="displayName")
    username = models.CharField(
        max_length=40,
        validators=[username_validator],
        db_index=True,
    )
    profile_image = models.CharField(
        max_length=1000,
        blank=True,
        default="",
        db_column="profileImage",
    )
    bio = models.TextField(max_length=500, blank=True, default="")
    favorite_genres = models.JSONField(
        default=list,
        blank=True,
        db_column="favoriteGenres",
    )
    is_public = models.BooleanField(default=True, db_column="isPublic")
    role = models.CharField(
        max_length=16,
        choices=UserRole.choices,
        default=UserRole.READER,
        db_index=True,
    )
    account_status = models.CharField(
        max_length=16,
        choices=AccountStatus.choices,
        default=AccountStatus.ACTIVE,
        db_column="accountStatus",
        db_index=True,
    )

    # Django auth/admin compatibility flags
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)

    created_at = models.DateTimeField(default=timezone.now, db_column="createdAt")
    updated_at = models.DateTimeField(default=timezone.now, db_column="updatedAt")

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["display_name"]

    class Meta:
        db_table = "sv_users"
        verbose_name = "User"
        verbose_name_plural = "Users"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["role", "account_status"], name="idx_user_role_status"),
        ]

    def __str__(self) -> str:
        return f"{self.display_name} <{self.uid}>"
