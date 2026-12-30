"""RBAC & PII isolation tests matching `firestore.rules`."""
from __future__ import annotations

from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.authentication.models import User, UserRole
from apps.authors.models import AuthorApplicationPrivate
from apps.core.models import AdminRecord


class PermissionsAndRBACTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.reader = User.objects.create_user(
            uid="uid_reader_1",
            email="reader1@example.com",
            display_name="Reader One",
            email_verified=True,
        )
        self.admin = User.objects.create_user(
            uid="uid_admin_1",
            email="admin@example.com",
            display_name="Platform Admin",
            role=UserRole.ADMIN,
            email_verified=True,
        )
        AdminRecord.objects.create(uid=self.admin.uid, email=self.admin.email)
        AuthorApplicationPrivate.objects.create(
            uid=self.reader.uid,
            user=self.reader,
            full_name_private="Private Legal Name",
            email_private="reader1@example.com",
            pen_name="Quiet Pen",
            agreed_to_policies=True,
        )

    def test_private_endpoints_block_anonymous(self):
        for url in [
            "/api/v1/admin/dashboard/",
            "/api/v1/admin/analytics/",
            "/api/v1/admin/users/",
            "/api/v1/newsletter-subscribers/",
            "/api/v1/contact-messages/",
            "/api/v1/reports/",
            "/api/v1/author-applications/",
        ]:
            resp = self.client.get(url)
            self.assertIn(resp.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN), url)

    def test_reader_cannot_access_admin_endpoints_or_create_poems(self):
        self.client.force_authenticate(user=self.reader)
        self.assertEqual(self.client.get("/api/v1/admin/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/admin/analytics/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(
                "/api/v1/poems/",
                {"title": "Unauthorized Poem", "content": "Words", "copyrightDeclaration": True},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_owner_sees_only_own_private_application(self):
        self.client.force_authenticate(user=self.reader)
        resp = self.client.get("/api/v1/author-applications/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data["results"]), 1)
        self.assertEqual(resp.data["results"][0]["uid"], self.reader.uid)

    def test_admin_can_access_dashboard_and_create_poem(self):
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.get("/api/v1/admin/dashboard/").status_code, status.HTTP_200_OK)
        resp = self.client.post(
            "/api/v1/poems/",
            {
                "title": "Silent Moonlight",
                "content": "Soft silver rests\nupon the quiet lake.",
                "category": "Love",
                "language": "English",
                "status": "published",
                "copyrightDeclaration": True,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["slug"], "silent-moonlight")
