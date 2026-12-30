"""Exact regex validators mirroring `src/lib/utils.ts` and `firestore.rules`."""
from __future__ import annotations

import re

from django.core.validators import RegexValidator

ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]+$")
SLUG_PATTERN = re.compile(r"^[a-z0-9-]{2,160}$")
USERNAME_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{2,40}$")
EMAIL_PATTERN = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$")
DAY_KEY_PATTERN = re.compile(r"^20[0-9]{2}-[0-1][0-9]-[0-3][0-9]$")
VISITOR_ID_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{8,64}$")
VIEW_KEY_PATTERN = re.compile(r"^[a-zA-Z0-9_-]{10,196}$")

id_validator = RegexValidator(
    regex=ID_PATTERN,
    message="Identifier may only contain ASCII letters, digits, underscores, and hyphens.",
)
slug_validator = RegexValidator(
    regex=SLUG_PATTERN,
    message="Slug must be 2-160 characters containing lowercase letters, digits, or hyphens.",
)
username_validator = RegexValidator(
    regex=USERNAME_PATTERN,
    message="Username must be 2-40 characters containing letters, digits, underscores, or hyphens.",
)
day_key_validator = RegexValidator(
    regex=DAY_KEY_PATTERN,
    message="dayKey must follow YYYY-MM-DD format (20xx).",
)
visitor_id_validator = RegexValidator(
    regex=VISITOR_ID_PATTERN,
    message="visitorId must be 8-64 characters matching [a-zA-Z0-9_-].",
)
view_key_validator = RegexValidator(
    regex=VIEW_KEY_PATTERN,
    message="viewKey must be 10-196 characters matching [a-zA-Z0-9_-].",
)
