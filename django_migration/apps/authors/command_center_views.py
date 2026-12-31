"""Server-rendered Django views for the Magical Love Author Command Center.

All 13 sections enforce strict backend authorization via `get_approved_author_profile`:
- Only approved authors (or platform admins) may access the Command Center.
- Every query is scoped strictly to the authenticated author's UID (`author.uid`).
- One author can NEVER read another author's private analytics, comments, audit logs,
  or mutate another author's poems or collections.
- Zero private reader PII (email, phone, IP, credentials) is ever sent to templates/exports.
"""
from __future__ import annotations

import json
import os
import time
import uuid
from datetime import datetime

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.cache import cache
from django.core.files.storage import default_storage
from django.core.paginator import Paginator
from django.db.models import Q
from django.http import Http404, HttpRequest, HttpResponse, HttpResponseForbidden
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.http import require_POST

from apps.analytics.models import InteractionEventType, PoemView, ReaderInteraction
from apps.core.permissions import is_platform_admin
from apps.core.utils import (
    extract_first_lines,
    sanitize_username,
    slugify_editorial,
    truncate_string,
)
from apps.core.validators import SLUG_PATTERN
from apps.engagement.models import (
    Bookmark,
    Comment,
    CommentReply,
    CommentStatus,
    Follow,
    Like,
    Notification,
    NotificationType,
)
from apps.engagement.services import add_comment_reply
from apps.moderation.models import (
    AuthorAuditLog,
    AuthorReaderRestriction,
    ModerationAction,
    ModerationRequest,
    ModerationRequestStatus,
    ModerationRequestType,
    RestrictionStatus,
    RestrictionType,
)
from apps.poetry.models import (
    Category,
    Collection,
    CollectionPoem,
    CollectionStatus,
    Poem,
    PoemReviewStatus,
    PoemRevision,
    PoemStatus,
)

from .models import (
    AuthorNotificationPreference,
    AuthorPermissions,
    AuthorProfile,
    NotificationFrequency,
)
from .permissions import (
    can_author_perform,
    get_approved_author_profile,
    get_author_notification_prefs,
    get_author_permissions,
)
from .services import (
    DATE_PRESETS,
    _public_reader_map,
    apply_reader_restriction,
    build_advanced_analytics_report,
    build_author_overview,
    build_individual_poem_analytics,
    build_reader_directory,
    build_reader_interactions,
    generate_author_csv,
    generate_author_pdf,
    log_author_audit,
    log_moderation_action,
    record_poem_revision,
    reinstate_reader_restriction,
    resolve_date_range,
)

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


def _require_author(request: HttpRequest) -> AuthorProfile | None:
    return get_approved_author_profile(request.user)


def _safe_url(value: str) -> str:
    raw = (value or "").strip()
    if not raw:
        return ""
    low = raw.lower()
    if low.startswith(("https://", "http://", "/")):
        return raw[:1000]
    return ""


def _save_uploaded_image(uploaded, folder: str) -> str:
    if not uploaded:
        return ""
    ext = os.path.splitext(uploaded.name)[1].lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise ValueError("Only JPG, PNG, WebP, and GIF images are supported.")
    if uploaded.size > MAX_IMAGE_BYTES:
        raise ValueError("Image must be smaller than 5 MB.")
    rel_path = f"{folder}/{int(time.time() * 1000)}_{uuid.uuid4().hex[:8]}{ext}"
    saved = default_storage.save(rel_path, uploaded)
    return default_storage.url(saved)


def _base_ctx(request: HttpRequest, author: AuthorProfile, section: str) -> dict:
    perms = get_author_permissions(author)
    unread_count = Notification.objects.filter(recipient_id=author.uid, is_read=False).count()
    pending_mod = ModerationRequest.objects.filter(
        author_id=author.uid,
        status__in=[ModerationRequestStatus.PENDING, ModerationRequestStatus.UNDER_REVIEW],
    ).count()
    return {
        "author_profile": author,
        "author_perms": perms,
        "cc_section": section,
        "cc_unread_count": unread_count,
        "cc_pending_mod": pending_mod,
        "date_presets": DATE_PRESETS,
        "is_admin_viewer": is_platform_admin(request.user),
    }


def _forbidden(msg: str = "Approved author access is required to open the Author Command Center.") -> HttpResponse:
    return HttpResponseForbidden(msg)


# ---------------------------------------------------------------------------
# 1. Overview
# ---------------------------------------------------------------------------

@login_required
def overview_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    preset = request.GET.get("range", "30d")
    start_str = request.GET.get("start", "")
    end_str = request.GET.get("end", "")
    start_dt, end_dt, norm_preset = resolve_date_range(preset, start_str, end_str)

    metrics = build_author_overview(author.uid, start_dt=start_dt, end_dt=end_dt)
    report = build_advanced_analytics_report(author.uid, start_dt=start_dt, end_dt=end_dt)

    ctx = _base_ctx(request, author, "overview")
    ctx.update({
        "metrics": metrics,
        "chart_labels_json": json.dumps(report["labels"]),
        "chart_views_json": json.dumps(report["series"]["views"]),
        "chart_likes_json": json.dumps(report["series"]["likes"]),
        "range_preset": norm_preset,
        "start_str": start_str,
        "end_str": end_str,
    })
    return render(request, "author_cc/overview.html", ctx)


# ---------------------------------------------------------------------------
# 2. My Poems (Complete CMS: create, edit, draft, preview, publish, unpublish,
#    schedule, soft-delete, restore, cover upload, revision history, review)
# ---------------------------------------------------------------------------

@login_required
def my_poems_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    if request.method == "POST":
        action = request.POST.get("action", "").strip()
        now = timezone.now()

        if action == "save_poem":
            existing_id = request.POST.get("poem_id", "").strip()
            title = truncate_string(request.POST.get("title", ""), 160)
            content = request.POST.get("content", "")[:25000]
            if not title or not content.strip():
                messages.error(request, "Title and poem content are required.")
                return redirect("author-cc-poems")

            status_choice = request.POST.get("status", PoemStatus.DRAFT)
            if status_choice not in {PoemStatus.DRAFT, PoemStatus.PUBLISHED, PoemStatus.ARCHIVED}:
                status_choice = PoemStatus.DRAFT

            raw_sched = request.POST.get("scheduled_for", "").strip()
            scheduled_for = None
            if raw_sched:
                try:
                    dt = datetime.fromisoformat(raw_sched)
                    scheduled_for = timezone.make_aware(dt) if timezone.is_naive(dt) else dt
                    if scheduled_for > now and status_choice == PoemStatus.PUBLISHED:
                        status_choice = PoemStatus.DRAFT
                except ValueError:
                    messages.error(request, "Invalid schedule date/time format.")
                    return redirect("author-cc-poems")

            raw_slug = request.POST.get("slug", "").strip().lower()
            slug = raw_slug if SLUG_PATTERN.match(raw_slug) else slugify_editorial(raw_slug or title)
            category = truncate_string(request.POST.get("category", "Love"), 60) or "Love"
            tags = [truncate_string(t, 40) for t in request.POST.get("tags", "").split(",") if t.strip()][:10] or [category]
            excerpt = truncate_string(request.POST.get("excerpt", "") or extract_first_lines(content), 500)
            change_summary = truncate_string(request.POST.get("change_summary", ""), 240)

            cover_url = _safe_url(request.POST.get("cover_image_url", ""))
            if request.FILES.get("cover_image"):
                try:
                    cover_url = _save_uploaded_image(request.FILES["cover_image"], f"covers/{author.uid}")
                except ValueError as exc:
                    messages.error(request, str(exc))
                    return redirect("author-cc-poems")

            collection_id = request.POST.get("collection_id", "").strip()
            collection_title = ""
            if collection_id:
                col_obj = Collection.objects.filter(collection_id=collection_id, author_id=author.uid).first()
                if col_obj:
                    collection_title = col_obj.title
                else:
                    collection_id = ""

            if existing_id:
                poem = Poem.objects.filter(poem_id=existing_id, author_id=author.uid).first()
                if not poem:
                    return _forbidden("You can only edit your own poems.")
                poem.title = title
                poem.subtitle = truncate_string(request.POST.get("subtitle", ""), 200)
                poem.content = content
                poem.excerpt = excerpt
                poem.intro = truncate_string(request.POST.get("intro", ""), 800)
                poem.category = category
                poem.tags = tags
                poem.language = truncate_string(request.POST.get("language", "English"), 40) or "English"
                poem.slug = slug[:160]
                poem.status = status_choice
                poem.scheduled_for = scheduled_for
                poem.comments_enabled = request.POST.get("comments_enabled") == "on"
                poem.collection_id = collection_id
                poem.collection_title = collection_title
                if cover_url:
                    poem.cover_image = cover_url
                if status_choice == PoemStatus.PUBLISHED and not poem.published_at:
                    poem.published_at = now
                poem.updated_at = now
                poem.save()
                record_poem_revision(poem, request.user.pk, change_summary or "Updated poem details")
                log_author_audit(
                    author_id=author.uid,
                    actor=request.user,
                    action="poem_edit",
                    resource_type="poem",
                    resource_id=poem.poem_id,
                    details={"status": poem.status, "title": poem.title},
                )
                messages.success(request, f'Saved changes to "{poem.title}".')
            else:
                new_id = f"poem_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
                poem = Poem.objects.create(
                    poem_id=new_id,
                    author_id=author.uid,
                    author=author,
                    author_pen_name=author.pen_name,
                    author_username=author.username,
                    author_avatar=author.profile_image,
                    title=title,
                    subtitle=truncate_string(request.POST.get("subtitle", ""), 200),
                    content=content,
                    excerpt=excerpt,
                    intro=truncate_string(request.POST.get("intro", ""), 800),
                    category=category,
                    tags=tags,
                    language=truncate_string(request.POST.get("language", "English"), 40) or "English",
                    collection_id=collection_id,
                    collection_title=collection_title,
                    cover_image=cover_url,
                    slug=slug[:160],
                    status=status_choice,
                    scheduled_for=scheduled_for,
                    comments_enabled=request.POST.get("comments_enabled", "on") == "on",
                    copyright_declaration=request.POST.get("copyright_declaration", "on") == "on",
                    published_at=now if status_choice == PoemStatus.PUBLISHED else None,
                    created_at=now,
                    updated_at=now,
                )
                record_poem_revision(poem, request.user.pk, change_summary or "Initial version")
                log_author_audit(
                    author_id=author.uid,
                    actor=request.user,
                    action="poem_create",
                    resource_type="poem",
                    resource_id=poem.poem_id,
                    details={"status": poem.status, "title": poem.title},
                )
                messages.success(request, f'Created "{poem.title}".')

            cache.delete("sv_public_library_v1")
            return redirect("author-cc-poems")

        # Single-poem lifecycle actions (strict ownership check)
        pid = request.POST.get("poem_id", "").strip()
        poem = Poem.objects.filter(poem_id=pid, author_id=author.uid).first()
        if not poem:
            return _forbidden("You can only manage your own poems.")

        if action == "publish":
            poem.status = PoemStatus.PUBLISHED
            poem.published_at = poem.published_at or now
            poem.updated_at = now
            poem.save(update_fields=["status", "published_at", "updated_at"])
            log_author_audit(author_id=author.uid, actor=request.user, action="poem_publish", resource_type="poem", resource_id=poem.poem_id)
            messages.success(request, f'Published "{poem.title}".')
        elif action == "unpublish":
            poem.status = PoemStatus.DRAFT
            poem.updated_at = now
            poem.save(update_fields=["status", "updated_at"])
            log_author_audit(author_id=author.uid, actor=request.user, action="poem_unpublish", resource_type="poem", resource_id=poem.poem_id)
            messages.success(request, f'Moved "{poem.title}" back to drafts.')
        elif action == "soft_delete":
            poem.is_deleted = True
            poem.deleted_at = now
            poem.status = PoemStatus.ARCHIVED
            poem.updated_at = now
            poem.save(update_fields=["is_deleted", "deleted_at", "status", "updated_at"])
            log_moderation_action(actor=request.user, action="poem_delete", target_type="poem", target_id=poem.poem_id, poem_id=poem.poem_id)
            log_author_audit(author_id=author.uid, actor=request.user, action="poem_soft_delete", resource_type="poem", resource_id=poem.poem_id)
            messages.success(request, f'Moved "{poem.title}" to trash. You can restore it anytime.')
        elif action == "restore":
            poem.is_deleted = False
            poem.deleted_at = None
            poem.status = PoemStatus.DRAFT
            poem.updated_at = now
            poem.save(update_fields=["is_deleted", "deleted_at", "status", "updated_at"])
            log_moderation_action(actor=request.user, action="poem_restore", target_type="poem", target_id=poem.poem_id, poem_id=poem.poem_id)
            log_author_audit(author_id=author.uid, actor=request.user, action="poem_restore", resource_type="poem", resource_id=poem.poem_id)
            messages.success(request, f'Restored "{poem.title}" to drafts.')
        elif action == "submit_review":
            poem.review_status = PoemReviewStatus.PENDING_REVIEW
            poem.updated_at = now
            poem.save(update_fields=["review_status", "updated_at"])
            log_moderation_action(actor=request.user, action="poem_submit_review", target_type="poem", target_id=poem.poem_id, poem_id=poem.poem_id)
            log_author_audit(author_id=author.uid, actor=request.user, action="poem_submit_review", resource_type="poem", resource_id=poem.poem_id)
            messages.success(request, f'Submitted "{poem.title}" for administrative review.')

        cache.delete("sv_public_library_v1")
        return redirect("author-cc-poems")

    status_filter = request.GET.get("status", "all").strip()
    search_q = request.GET.get("q", "").strip()
    edit_id = request.GET.get("edit", "").strip()
    rev_id = request.GET.get("revisions", "").strip()

    poems_qs = Poem.objects.filter(author_id=author.uid)
    if status_filter == "trash":
        poems_qs = poems_qs.filter(is_deleted=True)
    elif status_filter in {PoemStatus.PUBLISHED, PoemStatus.DRAFT, PoemStatus.ARCHIVED}:
        poems_qs = poems_qs.filter(is_deleted=False, status=status_filter)
    else:
        poems_qs = poems_qs.filter(is_deleted=False)

    if search_q:
        poems_qs = poems_qs.filter(Q(title__icontains=search_q) | Q(category__icontains=search_q) | Q(content__icontains=search_q))

    poems_qs = poems_qs.order_by("-updated_at", "-created_at")
    paginator = Paginator(poems_qs, 20)
    page_obj = paginator.get_page(request.GET.get("page"))

    editing_poem = Poem.objects.filter(poem_id=edit_id, author_id=author.uid).first() if edit_id else None
    revisions = PoemRevision.objects.filter(poem_id_raw=rev_id, poem__author_id=author.uid).order_by("-version_number") if rev_id else []
    revision_poem = Poem.objects.filter(poem_id=rev_id, author_id=author.uid).first() if rev_id else None

    ctx = _base_ctx(request, author, "my_poems")
    ctx.update({
        "page_obj": page_obj,
        "status_filter": status_filter,
        "search_q": search_q,
        "editing_poem": editing_poem,
        "show_editor": bool(editing_poem or request.GET.get("new") == "1"),
        "revisions": revisions,
        "revision_poem": revision_poem,
        "categories": Category.objects.all(),
        "collections": Collection.objects.filter(author_id=author.uid),
        "trash_count": Poem.objects.filter(author_id=author.uid, is_deleted=True).count(),
    })
    return render(request, "author_cc/my_poems.html", ctx)


# ---------------------------------------------------------------------------
# 3. Individual Poem Analytics
# ---------------------------------------------------------------------------

@login_required
def poem_analytics_index_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()
    if not can_author_perform(request.user, "can_view_detailed_analytics", author):
        return _forbidden("Detailed analytics permission is disabled for your account.")

    poems = Poem.objects.filter(author_id=author.uid, is_deleted=False).order_by("-view_count", "-like_count")
    ctx = _base_ctx(request, author, "poem_analytics")
    ctx["poems"] = poems
    return render(request, "author_cc/poem_analytics_index.html", ctx)


@login_required
def poem_analytics_detail_view(request: HttpRequest, poem_id: str) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()
    if not can_author_perform(request.user, "can_view_detailed_analytics", author):
        return _forbidden("Detailed analytics permission is disabled for your account.")

    poem = Poem.objects.filter(poem_id=poem_id, author_id=author.uid).first()
    if not poem:
        return _forbidden("You can only view analytics for your own poems.")

    preset = request.GET.get("range", "30d")
    start_str = request.GET.get("start", "")
    end_str = request.GET.get("end", "")
    start_dt, end_dt, norm_preset = resolve_date_range(preset, start_str, end_str)

    data = build_individual_poem_analytics(poem, start_dt=start_dt, end_dt=end_dt)
    ctx = _base_ctx(request, author, "poem_analytics")
    ctx.update({
        "data": data,
        "poem": poem,
        "range_preset": norm_preset,
        "start_str": start_str,
        "end_str": end_str,
        "chart_labels_json": json.dumps(data["chart_labels"]),
        "chart_views_json": json.dumps(data["chart_views"]),
        "chart_likes_json": json.dumps(data["chart_likes"]),
        "chart_comments_json": json.dumps(data["chart_comments"]),
        "chart_bookmarks_json": json.dumps(data["chart_bookmarks"]),
        "chart_read_json": json.dumps(data["chart_read_seconds"]),
        "milestones_json": json.dumps([
            data["reading"]["milestones"]["m25"],
            data["reading"]["milestones"]["m50"],
            data["reading"]["milestones"]["m75"],
            data["reading"]["milestones"]["m100"],
        ]),
    })
    return render(request, "author_cc/poem_analytics_detail.html", ctx)


# ---------------------------------------------------------------------------
# 4. Advanced Reader Analytics (12 BI Reports + Interactive Charts)
# ---------------------------------------------------------------------------

@login_required
def reader_analytics_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()
    if not can_author_perform(request.user, "can_view_detailed_analytics", author):
        return _forbidden("Detailed analytics permission is disabled for your account.")

    preset = request.GET.get("range", "30d")
    start_str = request.GET.get("start", "")
    end_str = request.GET.get("end", "")
    start_dt, end_dt, norm_preset = resolve_date_range(preset, start_str, end_str)

    report = build_advanced_analytics_report(author.uid, start_dt=start_dt, end_dt=end_dt)
    ctx = _base_ctx(request, author, "reader_analytics")
    ctx.update({
        "report": report,
        "range_preset": norm_preset,
        "start_str": start_str,
        "end_str": end_str,
        "chart_labels_json": json.dumps(report["labels"]),
        "chart_series_json": json.dumps(report["series"]),
        "growth_labels_json": json.dumps(report["growth"]["labels"]),
        "growth_values_json": json.dumps(report["growth"]["values"]),
        "visitor_split_json": json.dumps([report["visitors"]["new"], report["visitors"]["returning"]]),
        "device_labels_json": json.dumps(list(report["visitors"]["devices"].keys())),
        "device_values_json": json.dumps(list(report["visitors"]["devices"].values())),
    })
    return render(request, "author_cc/reader_analytics.html", ctx)


# ---------------------------------------------------------------------------
# 5. Likes & Interactions Centre (PII-free)
# ---------------------------------------------------------------------------

@login_required
def interactions_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    poem_id = request.GET.get("poem", "").strip()
    reader_q = request.GET.get("reader", "").strip()
    interaction_type = request.GET.get("type", "").strip()
    preset = request.GET.get("range", "30d")
    start_str = request.GET.get("start", "")
    end_str = request.GET.get("end", "")
    start_dt, end_dt, norm_preset = resolve_date_range(preset, start_str, end_str)

    items = build_reader_interactions(
        author_id=author.uid,
        poem_id=poem_id,
        reader_q=reader_q,
        interaction_type=interaction_type,
        start_dt=start_dt,
        end_dt=end_dt,
        limit=250,
    )
    paginator = Paginator(items, 30)
    page_obj = paginator.get_page(request.GET.get("page"))

    ctx = _base_ctx(request, author, "interactions")
    ctx.update({
        "page_obj": page_obj,
        "poems": Poem.objects.filter(author_id=author.uid, is_deleted=False).order_by("title"),
        "filter_poem": poem_id,
        "filter_reader": reader_q,
        "filter_type": interaction_type,
        "range_preset": norm_preset,
        "start_str": start_str,
        "end_str": end_str,
    })
    return render(request, "author_cc/interactions.html", ctx)


# ---------------------------------------------------------------------------
# 6. Comments & Moderation
# ---------------------------------------------------------------------------

@login_required
def comments_moderation_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    author_poem_ids = set(Poem.objects.filter(author_id=author.uid).values_list("poem_id", flat=True))

    if request.method == "POST":
        if not can_author_perform(request.user, "can_moderate_comments", author):
            return _forbidden("Comment moderation permission is not enabled for your account.")
        action = request.POST.get("action", "").strip()
        comment_id = request.POST.get("comment_id", "").strip()
        reason = truncate_string(request.POST.get("reason", ""), 320)
        comment = Comment.objects.filter(comment_id=comment_id).first()
        if not comment or comment.poem_id not in author_poem_ids:
            return _forbidden("You can only moderate comments on your own poems.")

        now = timezone.now()
        if action == "hide":
            comment.status = CommentStatus.HIDDEN
            comment.moderation_reason = reason
            comment.updated_at = now
            comment.save(update_fields=["status", "moderation_reason", "updated_at"])
            log_moderation_action(actor=request.user, action="comment_hide", target_type="comment", target_id=comment.comment_id, target_reader_id=comment.reader_id, poem_id=comment.poem_id, reason=reason)
            log_author_audit(author_id=author.uid, actor=request.user, action="comment_hide", resource_type="comment", resource_id=comment.comment_id, details={"reason": reason})
            messages.success(request, "Comment hidden from public view.")
        elif action == "unhide":
            comment.status = CommentStatus.VISIBLE
            comment.updated_at = now
            comment.save(update_fields=["status", "updated_at"])
            log_moderation_action(actor=request.user, action="comment_unhide", target_type="comment", target_id=comment.comment_id, target_reader_id=comment.reader_id, poem_id=comment.poem_id, reason=reason)
            log_author_audit(author_id=author.uid, actor=request.user, action="comment_unhide", resource_type="comment", resource_id=comment.comment_id)
            messages.success(request, "Comment restored to public view.")
        elif action == "soft_delete":
            comment.is_deleted = True
            comment.deleted_at = now
            comment.deleted_by_id = str(request.user.pk)
            comment.moderation_reason = reason
            comment.status = CommentStatus.HIDDEN
            comment.updated_at = now
            comment.save(update_fields=["is_deleted", "deleted_at", "deleted_by_id", "moderation_reason", "status", "updated_at"])
            log_moderation_action(actor=request.user, action="comment_soft_delete", target_type="comment", target_id=comment.comment_id, target_reader_id=comment.reader_id, poem_id=comment.poem_id, reason=reason)
            log_author_audit(author_id=author.uid, actor=request.user, action="comment_soft_delete", resource_type="comment", resource_id=comment.comment_id, details={"reason": reason})
            messages.success(request, "Comment removed and preserved in audit log.")
        elif action == "reply":
            reply_content = request.POST.get("reply_content", "")
            try:
                add_comment_reply(comment, request.user, reply_content, is_poem_author=True)
                log_author_audit(author_id=author.uid, actor=request.user, action="comment_reply", resource_type="comment", resource_id=comment.comment_id)
                messages.success(request, "Reply posted.")
            except ValueError as exc:
                messages.error(request, str(exc))
        elif action == "delete_reply":
            reply_id = request.POST.get("reply_id", "").strip()
            reply = CommentReply.objects.filter(reply_id=reply_id, poem_id__in=author_poem_ids).first()
            if reply:
                reply.is_deleted = True
                reply.deleted_at = now
                reply.deleted_by_id = str(request.user.pk)
                reply.save(update_fields=["is_deleted", "deleted_at", "deleted_by_id"])
                log_moderation_action(actor=request.user, action="reply_delete", target_type="reply", target_id=reply.reply_id, poem_id=reply.poem_id, reason=reason)
                messages.success(request, "Reply removed.")
        elif action == "report":
            if len(reason) < 5:
                messages.error(request, "Please include a clear reason (min 5 characters) when reporting a comment.")
            else:
                ModerationRequest.objects.create(
                    request_id=f"mreq_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:6]}",
                    author_id=author.uid,
                    target_reader_id=comment.reader_id,
                    target_comment_id=comment.comment_id,
                    target_poem_id=comment.poem_id,
                    request_type=ModerationRequestType.COMMENT_REPORT,
                    reason=reason,
                    status=ModerationRequestStatus.PENDING,
                    created_at=now,
                    updated_at=now,
                )
                log_author_audit(author_id=author.uid, actor=request.user, action="comment_report", resource_type="comment", resource_id=comment.comment_id, details={"reason": reason})
                messages.success(request, "Comment reported to platform administrators.")

        cache.delete("sv_public_library_v1")
        return redirect("author-cc-comments")

    poem_filter = request.GET.get("poem", "").strip()
    search_q = request.GET.get("q", "").strip()
    commenter_q = request.GET.get("commenter", "").strip()
    status_filter = request.GET.get("status", "active").strip()

    qs = Comment.objects.filter(poem_id__in=author_poem_ids).select_related("poem").prefetch_related("replies")
    if status_filter == "visible":
        qs = qs.filter(is_deleted=False, status=CommentStatus.VISIBLE)
    elif status_filter == "hidden":
        qs = qs.filter(is_deleted=False, status=CommentStatus.HIDDEN)
    elif status_filter == "deleted":
        qs = qs.filter(is_deleted=True)
    else:
        qs = qs.filter(is_deleted=False)

    if poem_filter and poem_filter in author_poem_ids:
        qs = qs.filter(poem_id=poem_filter)
    if search_q:
        qs = qs.filter(content__icontains=search_q)
    if commenter_q:
        qs = qs.filter(reader_name__icontains=commenter_q)

    qs = qs.order_by("-created_at")
    paginator = Paginator(qs, 25)
    page_obj = paginator.get_page(request.GET.get("page"))

    reader_map = _public_reader_map([c.reader_id for c in page_obj.object_list])
    rows = [
        {
            "comment": c,
            "reader": reader_map.get(c.reader_id, {"display_name": c.reader_name, "profile_image": "", "profile_url": ""}),
            "replies": [r for r in c.replies.all() if not r.is_deleted],
        }
        for c in page_obj.object_list
    ]

    ctx = _base_ctx(request, author, "comments")
    ctx.update({
        "page_obj": page_obj,
        "rows": rows,
        "poems": Poem.objects.filter(author_id=author.uid, is_deleted=False).order_by("title"),
        "filter_poem": poem_filter,
        "filter_q": search_q,
        "filter_commenter": commenter_q,
        "filter_status": status_filter,
        "reported_requests": ModerationRequest.objects.filter(
            author_id=author.uid, request_type=ModerationRequestType.COMMENT_REPORT
        )[:20],
    })
    return render(request, "author_cc/comments.html", ctx)


# ---------------------------------------------------------------------------
# 7. Followers
# ---------------------------------------------------------------------------

@login_required
def followers_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    follows = list(Follow.objects.filter(author_id=author.uid).order_by("-created_at"))
    reader_map = _public_reader_map([f.reader_id for f in follows])
    poem_ids = list(Poem.objects.filter(author_id=author.uid).values_list("poem_id", flat=True))
    like_counts = {}
    for row in Like.objects.filter(poem_id__in=poem_ids, reader_id__in=list(reader_map.keys())).values("reader_id"):
        like_counts[row["reader_id"]] = like_counts.get(row["reader_id"], 0) + 1

    follower_rows = [
        {
            "reader": reader_map.get(f.reader_id, {"uid": f.reader_id, "display_name": "Reader", "profile_image": "", "profile_url": ""}),
            "followed_at": f.created_at,
            "likes_given": like_counts.get(f.reader_id, 0),
        }
        for f in follows
    ]
    ctx = _base_ctx(request, author, "followers")
    ctx.update({
        "follower_rows": follower_rows,
        "total_followers": len(follower_rows),
    })
    return render(request, "author_cc/followers.html", ctx)


# ---------------------------------------------------------------------------
# 8. Reader Management & Account Control Centre
# ---------------------------------------------------------------------------

@login_required
def reader_management_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    if request.method == "POST":
        action = request.POST.get("action", "").strip()
        reader_id = request.POST.get("reader_id", "").strip()
        reason = truncate_string(request.POST.get("reason", ""), 800)

        if action == "restrict":
            if request.POST.get("confirm") != "yes":
                messages.error(request, "Please confirm the moderation action before proceeding.")
                return redirect("author-cc-readers")
            restriction_type = request.POST.get("restriction_type", RestrictionType.BLOCK_COMMENTS)
            dur_raw = request.POST.get("duration_days", "7")
            try:
                duration_days = int(dur_raw)
            except ValueError:
                duration_days = 7
            restr, msg = apply_reader_restriction(
                author=author,
                actor=request.user,
                reader_id=reader_id,
                restriction_type=restriction_type,
                reason=reason,
                duration_days=duration_days,
            )
            if restr:
                messages.success(request, msg)
            else:
                messages.error(request, msg)
            return redirect("author-cc-readers")

        if action == "reinstate":
            restriction_id = request.POST.get("restriction_id", "").strip()
            ok, msg = reinstate_reader_restriction(
                author=author,
                actor=request.user,
                restriction_id=restriction_id,
                reason=reason or "Reinstated by author",
            )
            messages.success(request, msg) if ok else messages.error(request, msg)
            return redirect("author-cc-readers")

        if action == "escalate":
            req_type = request.POST.get("request_type", ModerationRequestType.READER_REPORT)
            if req_type not in {
                ModerationRequestType.READER_REPORT,
                ModerationRequestType.ACCOUNT_REVIEW,
                ModerationRequestType.SUSPENSION_REQUEST,
                ModerationRequestType.DEACTIVATION_REQUEST,
            }:
                req_type = ModerationRequestType.READER_REPORT
            if len(reason) < 5:
                messages.error(request, "Please provide a clear reason (at least 5 characters).")
                return redirect("author-cc-readers")
            now = timezone.now()
            ModerationRequest.objects.create(
                request_id=f"mreq_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:6]}",
                author_id=author.uid,
                target_reader_id=reader_id,
                request_type=req_type,
                reason=reason,
                status=ModerationRequestStatus.PENDING,
                created_at=now,
                updated_at=now,
            )
            log_author_audit(
                author_id=author.uid,
                actor=request.user,
                action=f"request_{req_type}",
                resource_type="reader",
                resource_id=reader_id,
                details={"reason": reason},
            )
            messages.success(request, "Moderation request submitted for administrator review.")
            return redirect("author-cc-readers")

    search = request.GET.get("q", "").strip()
    sort = request.GET.get("sort", "interactions").strip()
    directory = build_reader_directory(author.uid, search=search, sort=sort)
    restrictions = AuthorReaderRestriction.objects.filter(author_id=author.uid).order_by("-created_at")[:60]
    requests_qs = ModerationRequest.objects.filter(author_id=author.uid).order_by("-created_at")[:60]

    ctx = _base_ctx(request, author, "readers")
    ctx.update({
        "readers": directory,
        "search_q": search,
        "sort_key": sort,
        "restrictions": restrictions,
        "moderation_requests": requests_qs,
    })
    return render(request, "author_cc/readers.html", ctx)


# ---------------------------------------------------------------------------
# 9. Collections Management
# ---------------------------------------------------------------------------

@login_required
def collections_manage_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    if request.method == "POST":
        action = request.POST.get("action", "save")
        now = timezone.now()
        if action == "save":
            col_id = request.POST.get("collection_id", "").strip()
            title = truncate_string(request.POST.get("title", ""), 160)
            desc = truncate_string(request.POST.get("description", ""), 1500)
            if not title or len(desc) < 5:
                messages.error(request, "Collection title and description (min 5 chars) are required.")
                return redirect("author-cc-collections")
            # Only allow author's own poems inside their collection
            owned_ids = set(Poem.objects.filter(author_id=author.uid, is_deleted=False).values_list("poem_id", flat=True))
            poem_ids = [pid for pid in request.POST.getlist("poem_ids") if pid in owned_ids][:100]
            cover_url = _safe_url(request.POST.get("cover_image_url", ""))
            if request.FILES.get("cover_image"):
                try:
                    cover_url = _save_uploaded_image(request.FILES["cover_image"], f"collections/{author.uid}")
                except ValueError as exc:
                    messages.error(request, str(exc))
                    return redirect("author-cc-collections")

            if col_id:
                col = Collection.objects.filter(collection_id=col_id, author_id=author.uid).first()
                if not col:
                    return _forbidden("You can only edit your own collections.")
                col.title = title
                col.subtitle = truncate_string(request.POST.get("subtitle", ""), 200)
                col.description = desc
                col.genre = truncate_string(request.POST.get("genre", "Love"), 60) or "Love"
                col.language = truncate_string(request.POST.get("language", "English"), 40) or "English"
                col.status = request.POST.get("status", CollectionStatus.PUBLISHED)
                col.poem_ids = poem_ids
                if cover_url:
                    col.cover_image = cover_url
                col.updated_at = now
                col.save()
                CollectionPoem.objects.filter(collection=col).delete()
                CollectionPoem.objects.bulk_create(
                    [CollectionPoem(collection=col, poem_id=pid, position=i) for i, pid in enumerate(poem_ids)]
                )
                messages.success(request, f'Updated collection "{col.title}".')
            else:
                new_id = f"col_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
                col = Collection.objects.create(
                    collection_id=new_id,
                    author_id=author.uid,
                    author=author,
                    author_pen_name=author.pen_name,
                    title=title,
                    subtitle=truncate_string(request.POST.get("subtitle", ""), 200),
                    description=desc,
                    cover_image=cover_url,
                    genre=truncate_string(request.POST.get("genre", "Love"), 60) or "Love",
                    language=truncate_string(request.POST.get("language", "English"), 40) or "English",
                    poem_ids=poem_ids,
                    publication_date=now.strftime("%Y-%m-%d"),
                    status=request.POST.get("status", CollectionStatus.PUBLISHED),
                    created_at=now,
                    updated_at=now,
                )
                CollectionPoem.objects.bulk_create(
                    [CollectionPoem(collection=col, poem_id=pid, position=i) for i, pid in enumerate(poem_ids)]
                )
                messages.success(request, f'Created collection "{col.title}".')
            log_author_audit(author_id=author.uid, actor=request.user, action="collection_save", resource_type="collection", resource_id=col.collection_id)
            cache.delete("sv_public_library_v1")
            return redirect("author-cc-collections")

        if action == "delete":
            col_id = request.POST.get("collection_id", "").strip()
            col = Collection.objects.filter(collection_id=col_id, author_id=author.uid).first()
            if not col:
                return _forbidden("You can only delete your own collections.")
            col.delete()
            log_author_audit(author_id=author.uid, actor=request.user, action="collection_delete", resource_type="collection", resource_id=col_id)
            cache.delete("sv_public_library_v1")
            messages.success(request, "Collection deleted.")
            return redirect("author-cc-collections")

    collections = Collection.objects.filter(author_id=author.uid).order_by("-created_at")
    poems = Poem.objects.filter(author_id=author.uid, is_deleted=False).order_by("-published_at")
    edit_col_id = request.GET.get("edit", "").strip()
    editing_col = Collection.objects.filter(collection_id=edit_col_id, author_id=author.uid).first() if edit_col_id else None
    ctx = _base_ctx(request, author, "collections")
    ctx.update({"collections": collections, "poems": poems, "editing_col": editing_col})
    return render(request, "author_cc/collections.html", ctx)


# ---------------------------------------------------------------------------
# 10. Author Profile & Live Public Preview
# ---------------------------------------------------------------------------

@login_required
def profile_manage_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    if request.method == "POST":
        author.pen_name = truncate_string(request.POST.get("pen_name", author.pen_name), 100) or author.pen_name
        author.username = sanitize_username(request.POST.get("username", author.username))
        author.biography = truncate_string(request.POST.get("biography", ""), 1200)
        author.writing_intro = truncate_string(request.POST.get("writing_intro", ""), 800)
        author.country = truncate_string(request.POST.get("country", ""), 80)
        author.language = truncate_string(request.POST.get("language", "English"), 40) or "English"
        author.website = _safe_url(request.POST.get("website", ""))
        author.is_public = request.POST.get("is_public") == "on"
        author.social_links = {
            "instagram": _safe_url(request.POST.get("social_instagram", "")),
            "twitter": _safe_url(request.POST.get("social_twitter", "")),
            "linkedin": _safe_url(request.POST.get("social_linkedin", "")),
            "youtube": _safe_url(request.POST.get("social_youtube", "")),
        }
        if request.FILES.get("profile_image"):
            try:
                author.profile_image = _save_uploaded_image(request.FILES["profile_image"], f"avatars/{author.uid}")
            except ValueError as exc:
                messages.error(request, str(exc))
                return redirect("author-cc-profile")
        elif request.POST.get("profile_image_url"):
            author.profile_image = _safe_url(request.POST.get("profile_image_url", ""))
        author.updated_at = timezone.now()
        author.save()
        log_author_audit(author_id=author.uid, actor=request.user, action="profile_update", resource_type="author_profile", resource_id=author.uid)
        cache.delete("sv_public_library_v1")
        messages.success(request, "Author profile updated.")
        return redirect("author-cc-profile")

    published_count = Poem.objects.filter(author_id=author.uid, status=PoemStatus.PUBLISHED, is_deleted=False).count()
    collections_count = Collection.objects.filter(author_id=author.uid, status=CollectionStatus.PUBLISHED).count()
    ctx = _base_ctx(request, author, "profile")
    ctx.update({
        "published_count": published_count,
        "collections_count": collections_count,
        "preview_mode": request.GET.get("preview") == "1",
    })
    return render(request, "author_cc/profile.html", ctx)


# ---------------------------------------------------------------------------
# 11. Notifications Centre
# ---------------------------------------------------------------------------

@login_required
def notifications_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()

    if request.method == "POST":
        action = request.POST.get("action", "")
        if action == "mark_read":
            nid = request.POST.get("notification_id", "")
            Notification.objects.filter(notification_id=nid, recipient_id=author.uid).update(is_read=True)
        elif action == "mark_all_read":
            Notification.objects.filter(recipient_id=author.uid, is_read=False).update(is_read=True)
            messages.success(request, "All notifications marked as read.")
        return redirect("author-cc-notifications")

    type_filter = request.GET.get("type", "").strip()
    state_filter = request.GET.get("state", "all").strip()
    qs = Notification.objects.filter(recipient_id=author.uid)
    if type_filter:
        qs = qs.filter(type=type_filter)
    if state_filter == "unread":
        qs = qs.filter(is_read=False)
    elif state_filter == "read":
        qs = qs.filter(is_read=True)

    qs = qs.order_by("-created_at")
    paginator = Paginator(qs, 30)
    page_obj = paginator.get_page(request.GET.get("page"))

    ctx = _base_ctx(request, author, "notifications")
    ctx.update({
        "page_obj": page_obj,
        "type_filter": type_filter,
        "state_filter": state_filter,
        "notification_types": NotificationType.choices,
    })
    return render(request, "author_cc/notifications.html", ctx)


# ---------------------------------------------------------------------------
# 12. Reports & Exports (CSV + PDF)
# ---------------------------------------------------------------------------

@login_required
def reports_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()
    preset = request.GET.get("range", "30d")
    start_str = request.GET.get("start", "")
    end_str = request.GET.get("end", "")
    start_dt, end_dt, norm_preset = resolve_date_range(preset, start_str, end_str)
    report = build_advanced_analytics_report(author.uid, start_dt=start_dt, end_dt=end_dt)

    ctx = _base_ctx(request, author, "exports")
    ctx.update({
        "report": report,
        "range_preset": norm_preset,
        "start_str": start_str,
        "end_str": end_str,
    })
    return render(request, "author_cc/reports.html", ctx)


@login_required
def export_csv_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()
    if not can_author_perform(request.user, "can_export_analytics", author):
        return _forbidden("Analytics export permission is disabled for your account.")

    start_dt, end_dt, norm_preset = resolve_date_range(
        request.GET.get("range", "30d"),
        request.GET.get("start", ""),
        request.GET.get("end", ""),
    )
    report = build_advanced_analytics_report(author.uid, start_dt=start_dt, end_dt=end_dt)
    payload = generate_author_csv(author.uid, report)
    log_author_audit(author_id=author.uid, actor=request.user, action="analytics_export_csv", resource_type="report", resource_id=norm_preset)
    resp = HttpResponse(payload, content_type="text/csv; charset=utf-8")
    resp["Content-Disposition"] = f'attachment; filename="magical-love-{author.username}-{norm_preset}.csv"'
    return resp


@login_required
def export_pdf_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()
    if not can_author_perform(request.user, "can_export_analytics", author):
        return _forbidden("Analytics export permission is disabled for your account.")

    start_dt, end_dt, norm_preset = resolve_date_range(
        request.GET.get("range", "30d"),
        request.GET.get("start", ""),
        request.GET.get("end", ""),
    )
    report = build_advanced_analytics_report(author.uid, start_dt=start_dt, end_dt=end_dt)
    preset_label = dict(DATE_PRESETS).get(norm_preset, norm_preset)
    pdf_bytes = generate_author_pdf(author, report, preset_label)
    log_author_audit(author_id=author.uid, actor=request.user, action="analytics_export_pdf", resource_type="report", resource_id=norm_preset)
    resp = HttpResponse(pdf_bytes, content_type="application/pdf")
    resp["Content-Disposition"] = f'attachment; filename="magical-love-{author.username}-{norm_preset}.pdf"'
    return resp


# ---------------------------------------------------------------------------
# 13. Account Settings, Notification Preferences & Audit Trail
# ---------------------------------------------------------------------------

@login_required
def settings_view(request: HttpRequest) -> HttpResponse:
    author = _require_author(request)
    if not author:
        return _forbidden()
    prefs = get_author_notification_prefs(author)

    if request.method == "POST":
        freq = request.POST.get("frequency", NotificationFrequency.INSTANT)
        if freq in {c[0] for c in NotificationFrequency.choices}:
            prefs.frequency = freq
        prefs.aggregate_repetitive = request.POST.get("aggregate_repetitive") == "on"
        prefs.notify_likes = request.POST.get("notify_likes") == "on"
        prefs.notify_comments = request.POST.get("notify_comments") == "on"
        prefs.notify_follows = request.POST.get("notify_follows") == "on"
        prefs.notify_bookmarks = request.POST.get("notify_bookmarks") == "on"
        prefs.notify_milestones = request.POST.get("notify_milestones") == "on"
        prefs.notify_moderation = request.POST.get("notify_moderation") == "on"
        prefs.notify_admin_messages = request.POST.get("notify_admin_messages") == "on"
        prefs.updated_at = timezone.now()
        prefs.save()
        log_author_audit(author_id=author.uid, actor=request.user, action="notification_prefs_update", resource_type="settings", resource_id=author.uid)
        messages.success(request, "Notification preferences saved.")
        return redirect("author-cc-settings")

    audit_logs = AuthorAuditLog.objects.filter(author_id=author.uid).order_by("-created_at")[:50]
    ctx = _base_ctx(request, author, "settings")
    ctx.update({
        "notif_prefs": prefs,
        "frequencies": NotificationFrequency.choices,
        "audit_logs": audit_logs,
    })
    return render(request, "author_cc/settings.html", ctx)
