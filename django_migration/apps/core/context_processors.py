"""Template context processors supplying book settings, theme, notifications, and auth flags."""
from __future__ import annotations

from django.conf import settings

from apps.core.models import SiteSettings
from apps.core.permissions import is_platform_admin
from apps.engagement.models import Notification


def site_context(request) -> dict:
    book = SiteSettings.objects.filter(setting_id="book").first()
    if book is None:
        book_data = {
            "authorName": "Vivek Sinha",
            "authorSubtitle": "Author & Poet",
            "aboutHeading": "About the Author",
            "aboutBio": (
                "Magical Love is a living digital poetry book gathered around quiet moments, "
                "honest feeling, and verses meant to be kept and shared."
            ),
            "bookBrief": "A universe of feelings, a million ways to express.",
            "linkedinUrl": "https://www.linkedin.com/",
        }
    else:
        book_data = {
            "authorName": book.author_name,
            "authorSubtitle": book.author_subtitle,
            "aboutHeading": book.about_heading,
            "aboutBio": book.about_bio,
            "bookBrief": book.book_brief,
            "linkedinUrl": book.linkedin_url or "https://www.linkedin.com/",
        }

    from apps.authors.permissions import is_approved_author as _is_approved_author

    user = getattr(request, "user", None)
    is_admin = is_platform_admin(user)
    is_author = _is_approved_author(user) if (user and user.is_authenticated) else False
    unread_count = 0
    if user and user.is_authenticated:
        unread_count = Notification.objects.filter(recipient_id=user.pk, is_read=False).count()

    theme = request.COOKIES.get("sv_theme", "light")
    author_mode = bool(is_admin and request.session.get("author_mode", True))
    google_oauth_enabled = bool(getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", ""))

    return {
        "book_settings": book_data,
        "is_platform_admin": is_admin,
        "is_approved_author": is_author,
        "author_mode": author_mode,
        "unread_notifications_count": unread_count,
        "ui_theme": "dark" if theme == "dark" else "light",
        "google_oauth_enabled": google_oauth_enabled,
        "current_year": 2026,
    }
