"""API parity tests: public library, atomic toggles, notifications, analytics clamping, CSV export."""
from __future__ import annotations

from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.analytics.models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor
from apps.authentication.models import User, UserRole
from apps.authors.models import ApprovalStatus, AuthorProfile
from apps.core.models import AdminRecord
from apps.engagement.models import Notification
from apps.poetry.models import Poem, PoemStatus


class ApiParityTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            uid="uid_author_admin",
            email="author-admin@example.com",
            display_name="Vivek Sinha",
            role=UserRole.ADMIN,
            email_verified=True,
        )
        AdminRecord.objects.create(uid=self.admin.uid, email=self.admin.email)
        self.author = AuthorProfile.objects.create(
            uid=self.admin.uid,
            user=self.admin,
            pen_name="Vivek Sinha",
            username="viveksinha",
            approval_status=ApprovalStatus.APPROVED,
        )
        self.reader = User.objects.create_user(
            uid="uid_reader_two",
            email="reader2@example.com",
            display_name="Ananya",
            email_verified=True,
        )
        self.poem = Poem.objects.create(
            poem_id="poem_midnight_1",
            author_id=self.author.uid,
            author=self.author,
            author_pen_name=self.author.pen_name,
            title="Midnight Letter",
            content="Stars keep the secret\nof every quiet heartbeat.",
            slug="midnight-letter",
            status=PoemStatus.PUBLISHED,
        )

    def test_public_library_payload_shape(self):
        resp = self.client.get("/api/v1/public-library/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        for key in ("poems", "authors", "collections", "categories", "likeCounts", "commentCounts", "bookSettings"):
            self.assertIn(key, resp.data)
        self.assertEqual(len(resp.data["poems"]), 1)

    def test_atomic_like_toggle_and_notification(self):
        self.client.force_authenticate(user=self.reader)
        # Like
        r1 = self.client.post(f"/api/v1/poems/{self.poem.poem_id}/like/")
        self.assertEqual(r1.status_code, status.HTTP_200_OK)
        self.assertTrue(r1.data["liked"])
        self.assertEqual(r1.data["likeCount"], 1)
        self.assertTrue(
            Notification.objects.filter(notification_id=f"like_{self.reader.uid}_{self.poem.poem_id}").exists()
        )
        # Unlike
        r2 = self.client.post(f"/api/v1/poems/{self.poem.poem_id}/like/")
        self.assertFalse(r2.data["liked"])
        self.assertEqual(r2.data["likeCount"], 0)

    def test_atomic_follow_toggle(self):
        self.client.force_authenticate(user=self.reader)
        r1 = self.client.post(f"/api/v1/authors/{self.author.uid}/follow/")
        self.assertTrue(r1.data["following"])
        self.assertEqual(r1.data["followerCount"], 1)
        r2 = self.client.post(f"/api/v1/authors/{self.author.uid}/follow/")
        self.assertFalse(r2.data["following"])
        self.assertEqual(r2.data["followerCount"], 0)

    def test_analytics_read_time_clamps_to_300_seconds(self):
        resp = self.client.post(
            "/api/v1/analytics/read-time/",
            {
                "visitorId": "visitor_abc12345",
                "poemId": self.poem.poem_id,
                "dayKey": "2026-12-30",
                "deltaSeconds": 99999,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["clampedDeltaSeconds"], 300)
        self.assertEqual(AnalyticsDaily.objects.get(day_key="2026-12-30").read_seconds, 300)
        self.assertEqual(AnalyticsVisitor.objects.get(visitor_id="visitor_abc12345").total_read_seconds, 300)
        self.assertEqual(
            AnalyticsPoemView.objects.get(view_key=f"visitor_abc12345_{self.poem.poem_id}").read_seconds, 300
        )

    def test_admin_analytics_csv_export(self):
        AnalyticsDaily.objects.create(day_key="2026-12-30", site_visits=10, poem_views=25, read_seconds=420)
        self.client.force_authenticate(user=self.admin)
        resp = self.client.get("/api/v1/admin/analytics/export-csv/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("text/csv", resp["Content-Type"])
        self.assertIn("2026-12-30,10,25,420", resp.content.decode("utf-8"))
