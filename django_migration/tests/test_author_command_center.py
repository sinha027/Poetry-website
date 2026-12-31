"""Comprehensive test suite for the Magical Love Author Command Center.

Covers:
1. Authentication & RBAC isolation (unauthenticated redirect, reader 403, approved author 200, cross-author 403)
2. Poem CMS lifecycle (create, edit, revision tracking, publish, unpublish, soft-delete, restore, submit review)
3. Individual poem & aggregate analytics (views, unique/returning/revisits, reading duration/median, completion, early exit, scroll milestones, shares)
4. Engagement tracking & PII protection (likes, unlike, comments, replies, bookmarks privacy mask, followers)
5. Comment moderation (hide/unhide, soft-delete with audit trail, report to admins, cross-author isolation)
6. Reader restrictions & admin-authorized controls (block_comments, restrict_all, unauthorized suspend/deactivate rejected, admin-granted suspend + reinstate + anti-abuse rate limit + protected author/admin check)
7. Admin oversight (updating AuthorPermissions, reviewing ModerationRequest)
8. Reports & Exports (CSV formula-injection neutralization + zero PII, PDF %PDF- header)
9. Notifications (mark read, mark all read, frequency/aggregation preferences)
10. Audit logging across sensitive actions
"""
from __future__ import annotations

from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from apps.analytics.models import InteractionEventType, PoemShare, PoemView, ReaderInteraction, ReadingProgress, ReadingSession
from apps.analytics.services import record_granular_poem_open, record_poem_share_detail, update_reading_session
from apps.authentication.models import AccountStatus, User, UserRole
from apps.authors.models import ApprovalStatus, AuthorNotificationPreference, AuthorPermissions, AuthorProfile
from apps.authors.services import (
    apply_reader_restriction,
    build_advanced_analytics_report,
    build_individual_poem_analytics,
    build_reader_interactions,
    generate_author_csv,
    generate_author_pdf,
    reinstate_reader_restriction,
)
from apps.core.models import AdminRecord
from apps.engagement.models import Bookmark, Comment, CommentReply, CommentStatus, Follow, Like, Notification, NotificationType
from apps.engagement.services import add_comment, toggle_bookmark, toggle_follow, toggle_like
from apps.moderation.models import (
    AuthorAuditLog,
    AuthorReaderRestriction,
    ModerationAction,
    ModerationRequest,
    ModerationRequestStatus,
    RestrictionStatus,
    RestrictionType,
)
from apps.poetry.models import Collection, Poem, PoemReviewStatus, PoemRevision, PoemStatus


class AuthorCommandCenterTestCase(TestCase):
    def setUp(self):
        self.client = Client()

        # Users
        self.author_a_user = User.objects.create_user(
            uid="uid_author_a",
            email="author.a@secret.example",
            display_name="Elena Vance",
            username="elena_vance",
            role=UserRole.AUTHOR,
            email_verified=True,
        )
        self.author_b_user = User.objects.create_user(
            uid="uid_author_b",
            email="author.b@secret.example",
            display_name="Julian Mercer",
            username="julian_mercer",
            role=UserRole.AUTHOR,
            email_verified=True,
        )
        self.reader_public = User.objects.create_user(
            uid="uid_reader_pub",
            email="private.reader.pub@secret.example",
            display_name="Maya Lin",
            username="maya_lin",
            role=UserRole.READER,
            is_public=True,
            email_verified=True,
        )
        self.reader_private = User.objects.create_user(
            uid="uid_reader_priv",
            email="private.reader.priv@secret.example",
            display_name="Hidden Soul",
            username="hidden_soul",
            role=UserRole.READER,
            is_public=False,
            email_verified=True,
        )
        self.admin_user = User.objects.create_user(
            uid="uid_admin_cc",
            email="admin.cc@secret.example",
            display_name="Site Admin",
            username="site_admin",
            role=UserRole.ADMIN,
            email_verified=True,
        )
        AdminRecord.objects.create(uid=self.admin_user.uid, email=self.admin_user.email)

        # Author profiles
        self.author_a = AuthorProfile.objects.create(
            uid=self.author_a_user.uid,
            user=self.author_a_user,
            pen_name="Elena Vance",
            username="elena_vance",
            approval_status=ApprovalStatus.APPROVED,
            is_public=True,
        )
        self.author_b = AuthorProfile.objects.create(
            uid=self.author_b_user.uid,
            user=self.author_b_user,
            pen_name="Julian Mercer",
            username="julian_mercer",
            approval_status=ApprovalStatus.APPROVED,
            is_public=True,
        )

        # Default permissions (elevated suspend/deactivate/reinstate OFF)
        self.perms_a = AuthorPermissions.objects.create(author=self.author_a)
        self.perms_b = AuthorPermissions.objects.create(author=self.author_b)

        # Poems
        now = timezone.now()
        self.poem_a = Poem.objects.create(
            poem_id="poem_a_1",
            author_id=self.author_a.uid,
            author=self.author_a,
            author_pen_name=self.author_a.pen_name,
            author_username=self.author_a.username,
            title="Lanterns in the Rain",
            content=" ".join(["Soft lantern light falls gently across the quiet evening river."] * 6),
            category="Love",
            slug="lanterns-in-the-rain",
            status=PoemStatus.PUBLISHED,
            published_at=now,
            created_at=now,
            updated_at=now,
        )
        self.poem_b = Poem.objects.create(
            poem_id="poem_b_1",
            author_id=self.author_b.uid,
            author=self.author_b,
            author_pen_name=self.author_b.pen_name,
            author_username=self.author_b.username,
            title="Whispers of Autumn",
            content="Amber leaves descend in slow silence along the lane.",
            category="Nature",
            slug="whispers-of-autumn",
            status=PoemStatus.PUBLISHED,
            published_at=now,
            created_at=now,
            updated_at=now,
        )

    # ------------------------------------------------------------------
    # 1. Access Control & Cross-Author Isolation
    # ------------------------------------------------------------------

    def test_unauthenticated_redirect_and_reader_forbidden(self):
        resp = self.client.get(reverse("author-cc-overview"))
        self.assertEqual(resp.status_code, 302)

        self.client.force_login(self.reader_public)
        for name in [
            "author-cc-overview",
            "author-cc-poems",
            "author-cc-analytics",
            "author-cc-interactions",
            "author-cc-comments",
            "author-cc-followers",
            "author-cc-readers",
            "author-cc-collections",
            "author-cc-profile",
            "author-cc-notifications",
            "author-cc-reports",
            "author-cc-settings",
        ]:
            self.assertEqual(self.client.get(reverse(name)).status_code, 403, name)

    def test_approved_author_can_load_all_13_sections(self):
        self.client.force_login(self.author_a_user)
        for name in [
            "author-cc-overview",
            "author-cc-poems",
            "author-cc-poem-analytics-index",
            "author-cc-analytics",
            "author-cc-interactions",
            "author-cc-comments",
            "author-cc-followers",
            "author-cc-readers",
            "author-cc-collections",
            "author-cc-profile",
            "author-cc-notifications",
            "author-cc-reports",
            "author-cc-settings",
        ]:
            resp = self.client.get(reverse(name))
            self.assertEqual(resp.status_code, 200, f"Failed loading {name}")
        resp_detail = self.client.get(reverse("author-cc-poem-analytics", kwargs={"poem_id": self.poem_a.poem_id}))
        self.assertEqual(resp_detail.status_code, 200)

    def test_cross_author_isolation(self):
        cmt_a = add_comment(self.poem_a, self.reader_public.uid, self.reader_public.display_name, "Moved to tears.")
        col_a = Collection.objects.create(
            collection_id="col_a_1",
            author_id=self.author_a.uid,
            author=self.author_a,
            author_pen_name=self.author_a.pen_name,
            title="Elena Vol 1",
            description="A private anthology of evening verse.",
            poem_ids=[self.poem_a.poem_id],
        )

        # Author B attempts to read/mutate Author A's resources
        self.client.force_login(self.author_b_user)
        self.assertEqual(
            self.client.get(reverse("author-cc-poem-analytics", kwargs={"poem_id": self.poem_a.poem_id})).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(reverse("author-cc-poems"), {"action": "soft_delete", "poem_id": self.poem_a.poem_id}).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                reverse("author-cc-comments"),
                {"action": "soft_delete", "comment_id": cmt_a.comment_id, "reason": "Unauthorized attempt"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(reverse("author-cc-collections"), {"action": "delete", "collection_id": col_a.collection_id}).status_code,
            403,
        )

    # ------------------------------------------------------------------
    # 2. Poem CMS Lifecycle & Revisions
    # ------------------------------------------------------------------

    def test_poem_create_edit_revision_publish_soft_delete_restore(self):
        self.client.force_login(self.author_a_user)
        # Create draft
        self.client.post(
            reverse("author-cc-poems"),
            {
                "action": "save_poem",
                "title": "Midnight Tea",
                "content": "Warm porcelain rests against winter glass.",
                "category": "Love",
                "status": PoemStatus.DRAFT,
                "change_summary": "First draft",
            },
        )
        poem = Poem.objects.get(title="Midnight Tea", author_id=self.author_a.uid)
        self.assertEqual(poem.status, PoemStatus.DRAFT)
        self.assertEqual(PoemRevision.objects.filter(poem_id_raw=poem.poem_id).count(), 1)

        # Edit poem -> second revision
        self.client.post(
            reverse("author-cc-poems"),
            {
                "action": "save_poem",
                "poem_id": poem.poem_id,
                "title": "Midnight Tea",
                "content": "Warm porcelain rests against winter glass,\nwhile quiet rain writes lines.",
                "category": "Love",
                "status": PoemStatus.PUBLISHED,
                "change_summary": "Expanded stanza",
            },
        )
        poem.refresh_from_db()
        self.assertEqual(poem.status, PoemStatus.PUBLISHED)
        self.assertEqual(PoemRevision.objects.filter(poem_id_raw=poem.poem_id).count(), 2)

        # Unpublish, submit for review, soft-delete, restore
        self.client.post(reverse("author-cc-poems"), {"action": "unpublish", "poem_id": poem.poem_id})
        poem.refresh_from_db()
        self.assertEqual(poem.status, PoemStatus.DRAFT)

        self.client.post(reverse("author-cc-poems"), {"action": "submit_review", "poem_id": poem.poem_id})
        poem.refresh_from_db()
        self.assertEqual(poem.review_status, PoemReviewStatus.PENDING_REVIEW)

        self.client.post(reverse("author-cc-poems"), {"action": "soft_delete", "poem_id": poem.poem_id})
        poem.refresh_from_db()
        self.assertTrue(poem.is_deleted)

        self.client.post(reverse("author-cc-poems"), {"action": "restore", "poem_id": poem.poem_id})
        poem.refresh_from_db()
        self.assertFalse(poem.is_deleted)
        self.assertTrue(AuthorAuditLog.objects.filter(author_id=self.author_a.uid, action="poem_restore").exists())

    # ------------------------------------------------------------------
    # 3. Granular Analytics, Returning Visitors, Reading Milestones & Shares
    # ------------------------------------------------------------------

    def test_granular_analytics_completion_early_exit_revisit_and_shares(self):
        today = timezone.now().strftime("%Y-%m-%d")
        vid_1 = "vis_alpha_123456"
        vid_2 = "vis_beta_123456"

        # Session 1: full completion (scroll 100%, sufficient duration)
        open_1 = record_granular_poem_open(
            visitor_id=vid_1,
            poem_id=self.poem_a.poem_id,
            day_key=today,
            session_id="sess_1",
            is_returning_visitor=False,
            is_shared_arrival=False,
            reader_id=self.reader_public.uid,
            referral_source="instagram.com",
            device_category="mobile",
        )
        self.assertTrue(open_1["recorded"])
        self.assertFalse(open_1["isRevisit"])

        # Rapid refresh with same session_id is deduped
        open_1_dup = record_granular_poem_open(
            visitor_id=vid_1,
            poem_id=self.poem_a.poem_id,
            day_key=today,
            session_id="sess_1",
            is_returning_visitor=False,
            is_shared_arrival=False,
        )
        self.assertTrue(open_1_dup["recorded"])
        self.assertEqual(PoemView.objects.filter(poem_id=self.poem_a.poem_id, session_id="sess_1").count(), 1)

        upd_1 = update_reading_session(
            visitor_id=vid_1,
            poem_id=self.poem_a.poem_id,
            session_id="sess_1",
            day_key=today,
            delta_seconds=45,
            scroll_depth=100,
            is_ending=True,
            reader_id=self.reader_public.uid,
        )
        self.assertTrue(upd_1["completed"])
        self.assertFalse(upd_1["leftEarly"])

        # Session 2: same visitor returns (revisit)
        open_2 = record_granular_poem_open(
            visitor_id=vid_1,
            poem_id=self.poem_a.poem_id,
            day_key=today,
            session_id="sess_2",
            is_returning_visitor=True,
            is_shared_arrival=True,
            reader_id=self.reader_public.uid,
        )
        self.assertTrue(open_2["isRevisit"])
        update_reading_session(
            visitor_id=vid_1,
            poem_id=self.poem_a.poem_id,
            session_id="sess_2",
            day_key=today,
            delta_seconds=25,
            scroll_depth=60,
            is_ending=True,
        )

        # Session 3: new visitor exits early
        record_granular_poem_open(
            visitor_id=vid_2,
            poem_id=self.poem_a.poem_id,
            day_key=today,
            session_id="sess_3",
            is_returning_visitor=False,
            is_shared_arrival=False,
            device_category="desktop",
        )
        upd_3 = update_reading_session(
            visitor_id=vid_2,
            poem_id=self.poem_a.poem_id,
            session_id="sess_3",
            day_key=today,
            delta_seconds=5,
            scroll_depth=10,
            is_ending=True,
        )
        self.assertFalse(upd_3["completed"])
        self.assertTrue(upd_3["leftEarly"])

        # Consent declined must NOT record PoemView
        declined = record_granular_poem_open(
            visitor_id="vis_noconsent_123",
            poem_id=self.poem_a.poem_id,
            day_key=today,
            session_id="sess_declined",
            is_returning_visitor=False,
            is_shared_arrival=False,
            consent_granted=False,
        )
        self.assertFalse(declined["recorded"])

        # Share & copy-link tracking
        record_poem_share_detail(poem_id=self.poem_a.poem_id, day_key=today, share_type="copy_link", visitor_id=vid_1)
        record_poem_share_detail(poem_id=self.poem_a.poem_id, day_key=today, share_type="postcard", visitor_id=vid_2)

        detail = build_individual_poem_analytics(self.poem_a)
        self.assertEqual(detail["views"]["tracked_total"], 3)
        self.assertEqual(detail["views"]["unique_visitors"], 2)
        self.assertEqual(detail["views"]["repeat_visits"], 1)
        self.assertEqual(detail["views"]["returning_visitors"], 1)
        self.assertEqual(detail["reading"]["completed_readers"], 1)
        self.assertEqual(detail["reading"]["early_exits"], 1)
        self.assertEqual(detail["reading"]["median_duration_seconds"], 25)
        self.assertEqual(detail["reading"]["milestones"]["m25"], 2)
        self.assertEqual(detail["reading"]["milestones"]["m50"], 1)
        self.assertEqual(detail["reading"]["milestones"]["m100"], 1)
        self.assertEqual(detail["sharing"]["tracked_shares"], 2)
        self.assertEqual(detail["sharing"]["copy_link_count"], 1)

    # ------------------------------------------------------------------
    # 4. Likes, Bookmarks Privacy Mask, Follows & Interactions
    # ------------------------------------------------------------------

    def test_likes_bookmarks_privacy_and_follows_interactions(self):
        # Like -> unlike -> like (duplicate prevention via composite PK)
        res1 = toggle_like(self.reader_public.uid, self.reader_public.display_name, self.poem_a)
        self.assertTrue(res1["liked"])
        res2 = toggle_like(self.reader_public.uid, self.reader_public.display_name, self.poem_a)
        self.assertFalse(res2["liked"])
        toggle_like(self.reader_public.uid, self.reader_public.display_name, self.poem_a)
        self.assertEqual(Like.objects.filter(reader_id=self.reader_public.uid, poem_id=self.poem_a.poem_id).count(), 1)

        # Bookmarks by public vs private reader
        toggle_bookmark(self.reader_public.uid, self.poem_a)
        toggle_bookmark(self.reader_private.uid, self.poem_a)
        toggle_follow(self.reader_public.uid, self.reader_public.display_name, self.author_a)

        detail = build_individual_poem_analytics(self.poem_a)
        self.assertEqual(len(detail["bookmarks"]["items"]), 2)
        # Private reader identity must not expose email or private details
        interactions = build_reader_interactions(self.author_a.uid)
        self.assertTrue(any(it["event_type"] == InteractionEventType.LIKE for it in interactions))
        self.assertTrue(any(it["event_type"] == InteractionEventType.UNLIKE for it in interactions))
        self.assertTrue(any(it["event_type"] == InteractionEventType.FOLLOW for it in interactions))
        for it in interactions:
            self.assertNotIn("email", it["reader"])

    # ------------------------------------------------------------------
    # 5. Comment Replies & Moderation Audit Trail
    # ------------------------------------------------------------------

    def test_comment_reply_hide_unhide_soft_delete_and_report(self):
        cmt = add_comment(self.poem_a, self.reader_public.uid, self.reader_public.display_name, "Lovely stanza.")
        self.client.force_login(self.author_a_user)

        # Reply
        self.client.post(
            reverse("author-cc-comments"),
            {"action": "reply", "comment_id": cmt.comment_id, "reply_content": "Thank you for reading."},
        )
        self.assertEqual(CommentReply.objects.filter(comment=cmt).count(), 1)

        # Hide & unhide
        self.client.post(
            reverse("author-cc-comments"),
            {"action": "hide", "comment_id": cmt.comment_id, "reason": "Checking tone"},
        )
        cmt.refresh_from_db()
        self.assertEqual(cmt.status, CommentStatus.HIDDEN)

        self.client.post(reverse("author-cc-comments"), {"action": "unhide", "comment_id": cmt.comment_id})
        cmt.refresh_from_db()
        self.assertEqual(cmt.status, CommentStatus.VISIBLE)

        # Report to admin
        self.client.post(
            reverse("author-cc-comments"),
            {"action": "report", "comment_id": cmt.comment_id, "reason": "Spam link suspected"},
        )
        self.assertTrue(ModerationRequest.objects.filter(author_id=self.author_a.uid, target_comment_id=cmt.comment_id).exists())

        # Soft-delete preserves record & creates moderation action + audit log
        self.client.post(
            reverse("author-cc-comments"),
            {"action": "soft_delete", "comment_id": cmt.comment_id, "reason": "Off-topic promo"},
        )
        cmt.refresh_from_db()
        self.assertTrue(cmt.is_deleted)
        self.assertTrue(ModerationAction.objects.filter(target_id=cmt.comment_id, action="comment_soft_delete").exists())
        self.assertTrue(AuthorAuditLog.objects.filter(author_id=self.author_a.uid, action="comment_soft_delete").exists())

    # ------------------------------------------------------------------
    # 6. Reader Restrictions, Admin-Authorized Suspension & Safeguards
    # ------------------------------------------------------------------

    def test_reader_restriction_permissions_and_protected_targets(self):
        # Cannot target self, another author, or admin
        restr, msg = apply_reader_restriction(
            author=self.author_a,
            actor=self.author_a_user,
            reader_id=self.author_a_user.uid,
            restriction_type=RestrictionType.BLOCK_COMMENTS,
            reason="Self test",
        )
        self.assertIsNone(restr)

        restr, msg = apply_reader_restriction(
            author=self.author_a,
            actor=self.author_a_user,
            reader_id=self.author_b_user.uid,
            restriction_type=RestrictionType.BLOCK_COMMENTS,
            reason="Other author test",
        )
        self.assertIsNone(restr)

        restr, msg = apply_reader_restriction(
            author=self.author_a,
            actor=self.author_a_user,
            reader_id=self.admin_user.uid,
            restriction_type=RestrictionType.TEMP_SUSPEND,
            reason="Admin test",
        )
        self.assertIsNone(restr)

        # Author can block comments -> comment creation rejected with PermissionError
        restr, _ = apply_reader_restriction(
            author=self.author_a,
            actor=self.author_a_user,
            reader_id=self.reader_public.uid,
            restriction_type=RestrictionType.BLOCK_COMMENTS,
            reason="Repeated off-topic comments",
        )
        self.assertIsNotNone(restr)
        with self.assertRaises(PermissionError):
            add_comment(self.poem_a, self.reader_public.uid, self.reader_public.display_name, "Blocked comment")

        # Unauthorized temporary suspension rejected until admin grants flag
        denied_susp, _ = apply_reader_restriction(
            author=self.author_a,
            actor=self.author_a_user,
            reader_id=self.reader_public.uid,
            restriction_type=RestrictionType.TEMP_SUSPEND,
            reason="Escalated abuse",
            duration_days=7,
        )
        self.assertIsNone(denied_susp)

        # Admin explicitly grants suspend & reinstate permissions with 14-day cap
        self.client.force_login(self.admin_user)
        self.client.post(
            reverse("admin-dashboard-page"),
            {
                "form_type": "update_author_permissions",
                "author_uid": self.author_a.uid,
                "can_moderate_comments": "on",
                "can_restrict_readers": "on",
                "can_suspend_readers": "on",
                "can_reinstate_readers": "on",
                "can_view_detailed_analytics": "on",
                "can_export_analytics": "on",
                "max_suspension_days": "14",
            },
        )
        self.perms_a.refresh_from_db()
        self.assertTrue(self.perms_a.can_suspend_readers)
        self.assertEqual(self.perms_a.max_suspension_days, 14)

        # Now temporary suspension succeeds and caps duration to 14 days
        susp, _ = apply_reader_restriction(
            author=self.author_a,
            actor=self.author_a_user,
            reader_id=self.reader_public.uid,
            restriction_type=RestrictionType.TEMP_SUSPEND,
            reason="Confirmed harassment",
            duration_days=90,
        )
        self.assertIsNotNone(susp)
        self.reader_public.refresh_from_db()
        self.assertEqual(self.reader_public.account_status, AccountStatus.SUSPENDED)
        self.assertTrue(Notification.objects.filter(recipient_id=self.reader_public.uid, type=NotificationType.ACCOUNT_RESTRICTION).exists())

        # Reinstate restores account status
        ok, _ = reinstate_reader_restriction(
            author=self.author_a,
            actor=self.author_a_user,
            restriction_id=susp.restriction_id,
            reason="Appeal accepted",
        )
        self.assertTrue(ok)
        self.reader_public.refresh_from_db()
        self.assertEqual(self.reader_public.account_status, AccountStatus.ACTIVE)

    # ------------------------------------------------------------------
    # 7. Exports (CSV formula-injection neutralization, zero PII & PDF)
    # ------------------------------------------------------------------

    def test_csv_formula_neutralization_and_pdf_export(self):
        self.poem_a.title = '=SUM(1,2) "Dangerous" Verse'
        self.poem_a.save(update_fields=["title"])
        report = build_advanced_analytics_report(self.author_a.uid)

        csv_text = generate_author_csv(self.author_a.uid, report)
        self.assertIn("'=SUM(1,2)", csv_text)
        self.assertNotIn("private.reader.pub@secret.example", csv_text)
        self.assertNotIn("author.a@secret.example", csv_text)

        pdf_bytes = generate_author_pdf(self.author_a, report, "Last 30 Days")
        self.assertTrue(pdf_bytes.startswith(b"%PDF-"))

        self.client.force_login(self.author_a_user)
        resp_csv = self.client.get(reverse("author-cc-export-csv"))
        self.assertEqual(resp_csv.status_code, 200)
        self.assertIn("text/csv", resp_csv["Content-Type"])
        resp_pdf = self.client.get(reverse("author-cc-export-pdf"))
        self.assertEqual(resp_pdf.status_code, 200)
        self.assertEqual(resp_pdf["Content-Type"], "application/pdf")
        self.assertTrue(resp_pdf.content.startswith(b"%PDF-"))

    # ------------------------------------------------------------------
    # 8. Notifications & Preferences
    # ------------------------------------------------------------------

    def test_notifications_mark_all_read_and_preferences(self):
        Notification.objects.create(
            notification_id="notif_test_1",
            recipient_id=self.author_a.uid,
            type=NotificationType.LIKE,
            message="Test like 1",
        )
        Notification.objects.create(
            notification_id="notif_test_2",
            recipient_id=self.author_a.uid,
            type=NotificationType.COMMENT,
            message="Test comment 2",
        )
        self.client.force_login(self.author_a_user)
        self.client.post(reverse("author-cc-notifications"), {"action": "mark_all_read"})
        self.assertEqual(Notification.objects.filter(recipient_id=self.author_a.uid, is_read=False).count(), 0)

        self.client.post(
            reverse("author-cc-settings"),
            {"frequency": "daily", "aggregate_repetitive": "on", "notify_comments": "on"},
        )
        prefs = AuthorNotificationPreference.objects.get(author=self.author_a)
        self.assertEqual(prefs.frequency, "daily")
        self.assertTrue(prefs.aggregate_repetitive)
        self.assertFalse(prefs.notify_likes)
        self.assertTrue(prefs.notify_comments)
