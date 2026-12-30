"""Automated tests for server-rendered HTML5 Django pages and workflows."""
from __future__ import annotations

import pytest
from django.urls import reverse
from django.utils import timezone

from apps.authentication.models import AdminRecord, User, UserRole
from apps.moderation.models import ContactMessage, NewsletterSubscriber
from apps.poetry.models import Category, Poem, PoemStatus


@pytest.mark.django_db
class TestPublicEditorialPages:
    def setup_method(self):
        now = timezone.now()
        Category.objects.create(
            category_id="cat_love",
            name="Love",
            slug="love",
            description="Romantic verses",
        )
        self.poem = Poem.objects.create(
            poem_id="poem_test_1",
            author_id="author_uid_1",
            author_pen_name="Vivek Sinha",
            author_username="viveksinha",
            title="Lanterns at Dusk",
            content="Two quiet shadows\nshare the amber light.\n\nThe evening listens.",
            excerpt="Two quiet shadows\nshare the amber light.",
            category="Love",
            tags=["love", "dusk"],
            language="English",
            slug="lanterns-at-dusk",
            status=PoemStatus.PUBLISHED,
            is_featured=True,
            is_daily_verse=True,
            published_at=now,
            created_at=now,
            updated_at=now,
        )

    def test_public_get_routes_render_html(self, client):
        routes = [
            reverse("home"),
            reverse("vertical-reader"),
            reverse("vertical-reader-slug", kwargs={"slug": self.poem.slug}),
            reverse("explore"),
            reverse("categories"),
            reverse("daily-verse"),
            reverse("collections"),
            reverse("poem-detail", kwargs={"slug": self.poem.slug}),
            reverse("authors"),
            reverse("about"),
            reverse("contact"),
            reverse("legal", kwargs={"doc": "privacy"}),
            reverse("legal", kwargs={"doc": "terms"}),
            reverse("legal", kwargs={"doc": "copyright"}),
            reverse("legal", kwargs={"doc": "guidelines"}),
            reverse("auth"),
        ]
        for url in routes:
            resp = client.get(url)
            assert resp.status_code == 200, f"Unexpected {resp.status_code} for {url}"
            assert "text/html" in resp["Content-Type"]
            # Standalone guarantee: no React / Vite / Firebase client bundle references
            body = resp.content.decode("utf-8")
            assert "firebaseapp.com" not in body
            assert "gstatic.com/firebasejs" not in body

    def test_contact_form_persists_message(self, client):
        resp = client.post(
            reverse("contact"),
            {
                "name": "Aarav",
                "email": "aarav@example.com",
                "subject": "Permission inquiry",
                "message": "May I share your poem in our college magazine?",
            },
        )
        assert resp.status_code == 200
        assert ContactMessage.objects.filter(email="aarav@example.com").exists()

    def test_newsletter_subscribe_persists(self, client):
        resp = client.post(
            reverse("newsletter-subscribe"),
            {"email": "reader@example.com"},
            HTTP_REFERER="/",
        )
        assert resp.status_code == 302
        assert NewsletterSubscriber.objects.filter(email="reader@example.com").exists()

    def test_auth_register_comment_and_logout(self, client):
        reg = client.post(
            reverse("auth"),
            {
                "action": "register",
                "display_name": "Meera",
                "email": "meera@example.com",
                "password": "SafePassword!2026",
            },
        )
        assert reg.status_code == 302
        assert client.get(reverse("reader-dashboard")).status_code == 200

        comment_resp = client.post(
            reverse("poem-detail", kwargs={"slug": self.poem.slug}),
            {"content": "This stanza stayed with me all evening."},
        )
        assert comment_resp.status_code == 302

        # Reader must not access Author Studio, Analytics, or Admin Dashboard
        assert client.get(reverse("author-studio")).status_code == 403
        assert client.get(reverse("author-analytics")).status_code == 403
        assert client.get(reverse("admin-dashboard-page")).status_code == 403

        logout_resp = client.post(reverse("logout"))
        assert logout_resp.status_code == 302

    def test_admin_can_access_studio_analytics_and_admin_dashboard(self, client):
        admin_user = User.objects.create_user(
            email="owner@example.com",
            password="AdminPassword!2026",
            display_name="Owner",
            username="owner",
            role=UserRole.ADMIN,
        )
        AdminRecord.objects.create(uid=admin_user.uid, email=admin_user.email)
        client.force_login(admin_user)

        for url_name in ("author-studio", "author-analytics", "admin-dashboard-page"):
            resp = client.get(reverse(url_name))
            assert resp.status_code == 200
