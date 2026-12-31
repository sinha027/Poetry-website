"""Complete HTML5 server-rendered Django views for The Silent Verse — Magical Love.

Covers every single page and workflow from the original React application:
- HomePage (Cover + About + Contents + embedded book scroll)
- VerticalReaderPage (immersive full-screen reading reel + collection mode)
- ExplorePage (search, category/language filters, sorting, pagination)
- CollectionsPage & CollectionDetailPage
- PoemDetailPage (full stanza reading, likes, bookmarks, comments, postcard, report)
- AuthorsPage & AuthorProfilePage (follow toggle, published poems)
- CategoriesPage & DailyVersePage
- AboutPage, ContactPage (real DB save), LegalPage (privacy/terms/copyright/guidelines)
- AuthPage (pure Django Email/Password Sign In + Create Account + optional Google OAuth)
- ReaderDashboardPage (bookmarks, likes, follows, history, notifications, profile editor, author apply)
- AuthorStudioPage (compose/edit/delete poems, collections, About & LinkedIn book settings)
- AuthorAnalyticsDashboard (daily rollups, visitor metrics, top poems, CSV export)
- AdminDashboardPage (users, author applications, poems flags, reports, categories, contacts, newsletter)
"""
from __future__ import annotations

import json
import time
import uuid

from django.contrib import messages
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.decorators import login_required
from django.core.cache import cache
from django.core.paginator import Paginator
from django.db.models import Q, Sum
from django.http import HttpRequest, HttpResponse, HttpResponseForbidden
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.http import require_POST

from apps.analytics.models import AnalyticsDaily, AnalyticsPoemView, AnalyticsVisitor
from apps.authentication.models import AccountStatus, User, UserRole
from apps.authors.models import ApprovalStatus, AuthorApplicationPrivate, AuthorPermissions, AuthorProfile
from apps.authors.permissions import get_author_permissions
from apps.authors.services import log_author_audit, log_moderation_action
from apps.core.models import SiteSettings
from apps.core.permissions import is_platform_admin
from apps.core.utils import (
    extract_first_lines,
    sanitize_username,
    slugify_editorial,
    truncate_string,
)
from apps.core.validators import EMAIL_PATTERN, SLUG_PATTERN
from apps.engagement.models import (
    Bookmark,
    Comment,
    CommentStatus,
    Follow,
    Like,
    Notification,
    NotificationType,
    ReadingHistory,
)
from apps.engagement.services import add_comment, record_reading_history
from apps.moderation.models import (
    AuthorAuditLog,
    ContactMessage,
    ModerationAction,
    ModerationRequest,
    ModerationRequestStatus,
    NewsletterSubscriber,
    Report,
    ReportStatus,
)
from apps.poetry.models import Category, Collection, CollectionPoem, CollectionStatus, Poem, PoemStatus


def _user_engagement_sets(user) -> dict:
    if not user or not user.is_authenticated:
        return {"liked_ids": set(), "bookmarked_ids": set(), "followed_ids": set()}
    return {
        "liked_ids": set(Like.objects.filter(reader_id=user.pk).values_list("poem_id", flat=True)),
        "bookmarked_ids": set(Bookmark.objects.filter(reader_id=user.pk).values_list("poem_id", flat=True)),
        "followed_ids": set(Follow.objects.filter(reader_id=user.pk).values_list("author_id", flat=True)),
    }


def _poem_postcard_json(poem: Poem) -> str:
    return json.dumps(
        {
            "poemId": poem.poem_id,
            "slug": poem.slug,
            "title": poem.title,
            "content": poem.content,
            "excerpt": poem.excerpt or extract_first_lines(poem.content, 4),
            "category": poem.category,
            "authorPenName": poem.author_pen_name,
        },
        ensure_ascii=False,
    )


def _attach_postcard_json(poems):
    for p in poems:
        p.postcard_json = _poem_postcard_json(p)
    return poems


# --- PUBLIC EDITORIAL PAGES ---

def home_view(request: HttpRequest) -> HttpResponse:
    poems = list(Poem.objects.filter(status=PoemStatus.PUBLISHED).select_related("author")[:60])
    featured = next((p for p in poems if p.is_featured), None)
    if featured:
        poems = [featured] + [p for p in poems if p.poem_id != featured.poem_id]
    _attach_postcard_json(poems)

    categories = Category.objects.all()[:18]
    collections = Collection.objects.filter(status=CollectionStatus.PUBLISHED)[:6]
    eng = _user_engagement_sets(request.user)
    return render(
        request,
        "pages/home.html",
        {
            "poems": poems,
            "featured_poem": featured or (poems[0] if poems else None),
            "categories": categories,
            "collections": collections,
            "active_nav": "cover",
            **eng,
        },
    )


def vertical_reader_view(request: HttpRequest, slug: str | None = None) -> HttpResponse:
    collection_id = request.GET.get("collection", "").strip()
    qs = Poem.objects.filter(status=PoemStatus.PUBLISHED).select_related("author")
    active_collection = None

    if collection_id:
        active_collection = Collection.objects.filter(
            collection_id=collection_id, status=CollectionStatus.PUBLISHED
        ).first()
        if active_collection and active_collection.poem_ids:
            poem_map = {p.poem_id: p for p in qs}
            ordered = [poem_map[pid] for pid in active_collection.poem_ids if pid in poem_map]
            extras = [
                p for p in qs
                if p.collection_id == active_collection.collection_id
                and p.poem_id not in active_collection.poem_ids
            ]
            poems = ordered + extras
        else:
            poems = list(qs[:60])
    else:
        poems = list(qs[:60])
        featured = next((p for p in poems if p.is_featured), None)
        if featured:
            poems = [featured] + [p for p in poems if p.poem_id != featured.poem_id]

    _attach_postcard_json(poems)
    eng = _user_engagement_sets(request.user)
    return render(
        request,
        "pages/vertical_reader.html",
        {
            "poems": poems,
            "active_collection": active_collection,
            "initial_slug": slug or "",
            "hide_chrome": True,
            **eng,
        },
    )


def explore_view(request: HttpRequest) -> HttpResponse:
    q = request.GET.get("q", "").strip()
    category = request.GET.get("category", "").strip()
    language = request.GET.get("language", "").strip()
    sort = request.GET.get("sort", "newest").strip()

    qs = Poem.objects.filter(status=PoemStatus.PUBLISHED).select_related("author")
    if q:
        qs = qs.filter(
            Q(title__icontains=q)
            | Q(content__icontains=q)
            | Q(author_pen_name__icontains=q)
            | Q(excerpt__icontains=q)
        )
    if category:
        qs = qs.filter(category__iexact=category)
    if language:
        qs = qs.filter(language__iexact=language)

    order_map = {
        "newest": "-published_at",
        "popular": "-like_count",
        "views": "-view_count",
        "title": "title",
    }
    qs = qs.order_by(order_map.get(sort, "-published_at"))

    paginator = Paginator(qs, 18)
    page_obj = paginator.get_page(request.GET.get("page"))
    _attach_postcard_json(page_obj.object_list)

    categories = Category.objects.all()
    languages = sorted(
        set(Poem.objects.filter(status=PoemStatus.PUBLISHED).values_list("language", flat=True))
    )
    eng = _user_engagement_sets(request.user)
    return render(
        request,
        "pages/explore.html",
        {
            "page_obj": page_obj,
            "categories": categories,
            "languages": languages,
            "q": q,
            "selected_category": category,
            "selected_language": language,
            "selected_sort": sort,
            "active_nav": "poems",
            **eng,
        },
    )


def categories_view(request: HttpRequest) -> HttpResponse:
    categories = list(Category.objects.all())
    counts = {}
    for p in Poem.objects.filter(status=PoemStatus.PUBLISHED).values_list("category", flat=True):
        key = (p or "").lower()
        counts[key] = counts.get(key, 0) + 1
    for cat in categories:
        cat.poem_count = counts.get(cat.name.lower(), 0)
    return render(request, "pages/categories.html", {"categories": categories, "active_nav": "contents"})


def daily_verse_view(request: HttpRequest) -> HttpResponse:
    poems = list(Poem.objects.filter(status=PoemStatus.PUBLISHED).select_related("author"))
    daily = next((p for p in poems if p.is_daily_verse), None)
    if not daily and poems:
        day_index = int(timezone.now().timestamp() // 86400) % len(poems)
        daily = poems[day_index]
    if daily:
        daily.postcard_json = _poem_postcard_json(daily)
    eng = _user_engagement_sets(request.user)
    return render(
        request,
        "pages/daily_verse.html",
        {"poem": daily, "today": timezone.now(), "active_nav": "poems", **eng},
    )


def collections_view(request: HttpRequest) -> HttpResponse:
    cols = Collection.objects.filter(status=CollectionStatus.PUBLISHED)
    return render(request, "pages/collections.html", {"collections": cols, "active_nav": "contents"})


def collection_detail_view(request: HttpRequest, collection_id: str) -> HttpResponse:
    col = get_object_or_404(Collection, collection_id=collection_id, status=CollectionStatus.PUBLISHED)
    all_poems = Poem.objects.filter(status=PoemStatus.PUBLISHED).select_related("author")
    poem_map = {p.poem_id: p for p in all_poems}
    ordered = [poem_map[pid] for pid in (col.poem_ids or []) if pid in poem_map]
    extras = [p for p in all_poems if p.collection_id == col.collection_id and p.poem_id not in (col.poem_ids or [])]
    poems = ordered + extras
    _attach_postcard_json(poems)
    eng = _user_engagement_sets(request.user)
    return render(
        request,
        "pages/collection_detail.html",
        {"collection": col, "poems": poems, "active_nav": "contents", **eng},
    )


def poem_detail_view(request: HttpRequest, slug: str) -> HttpResponse:
    qs = Poem.objects.select_related("author")
    if not is_platform_admin(request.user):
        qs = qs.filter(status=PoemStatus.PUBLISHED)
    poem = get_object_or_404(qs, slug=slug)

    if request.method == "POST":
        if not request.user.is_authenticated:
            messages.error(request, "Please sign in to leave a reader note.")
            return redirect(f"/auth/?next={request.path}")
        if not poem.comments_enabled:
            messages.error(request, "Comments are disabled for this poem.")
            return redirect("poem-detail", slug=slug)
        content = request.POST.get("content", "").strip()
        if content:
            add_comment(poem, request.user.pk, request.user.display_name, content)
            messages.success(request, "Your note has been added.")
        return redirect("poem-detail", slug=slug)

    if request.user.is_authenticated and not is_platform_admin(request.user):
        record_reading_history(request.user.pk, poem)

    poem.postcard_json = _poem_postcard_json(poem)
    comments = Comment.objects.filter(poem_id=poem.poem_id, status=CommentStatus.VISIBLE).order_by("-created_at")[:50]
    related = list(
        Poem.objects.filter(status=PoemStatus.PUBLISHED, category__iexact=poem.category)
        .exclude(poem_id=poem.poem_id)[:3]
    )
    _attach_postcard_json(related)
    eng = _user_engagement_sets(request.user)
    return render(
        request,
        "pages/poem_detail.html",
        {
            "poem": poem,
            "comments": comments,
            "related_poems": related,
            "active_nav": "poems",
            **eng,
        },
    )


def authors_view(request: HttpRequest) -> HttpResponse:
    authors = AuthorProfile.objects.filter(approval_status=ApprovalStatus.APPROVED)
    eng = _user_engagement_sets(request.user)
    return render(request, "pages/authors.html", {"authors": authors, "active_nav": "about", **eng})


def author_profile_view(request: HttpRequest, username: str) -> HttpResponse:
    author = get_object_or_404(AuthorProfile, username=username)
    if author.approval_status != ApprovalStatus.APPROVED and not (
        is_platform_admin(request.user)
        or (request.user.is_authenticated and request.user.pk == author.uid)
    ):
        return HttpResponseForbidden("This author profile is awaiting approval.")
    poems = list(Poem.objects.filter(author_id=author.uid, status=PoemStatus.PUBLISHED))
    _attach_postcard_json(poems)
    cols = Collection.objects.filter(author_id=author.uid, status=CollectionStatus.PUBLISHED)
    eng = _user_engagement_sets(request.user)
    return render(
        request,
        "pages/author_profile.html",
        {"author": author, "poems": poems, "collections": cols, "active_nav": "about", **eng},
    )


def about_view(request: HttpRequest) -> HttpResponse:
    return render(request, "pages/about.html", {"active_nav": "about"})


def contact_view(request: HttpRequest) -> HttpResponse:
    sent = False
    if request.method == "POST":
        name = truncate_string(request.POST.get("name", ""), 120)
        email = truncate_string(request.POST.get("email", ""), 254)
        subject = truncate_string(request.POST.get("subject", ""), 160)
        body = truncate_string(request.POST.get("message", ""), 2500)
        if name and EMAIL_PATTERN.match(email) and subject and len(body) >= 10:
            ContactMessage.objects.create(
                message_id=f"msg_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:4]}",
                name=name,
                email=email,
                subject=subject,
                message=body,
                created_at=timezone.now(),
            )
            sent = True
            messages.success(request, "Your message has been delivered to our editorial desk.")
        else:
            messages.error(request, "Please complete all fields with a valid email and message (min 10 characters).")
    return render(request, "pages/contact.html", {"sent": sent, "active_nav": "about"})


@require_POST
def newsletter_subscribe_view(request: HttpRequest) -> HttpResponse:
    email = truncate_string(request.POST.get("email", "").lower(), 254)
    if EMAIL_PATTERN.match(email):
        NewsletterSubscriber.objects.create(
            subscriber_id=f"sub_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:4]}",
            email=email,
            subscribed_at=timezone.now(),
        )
        messages.success(request, "Thank you for subscribing to Magical Love letters.")
    else:
        messages.error(request, "Please enter a valid email address.")
    return redirect(request.META.get("HTTP_REFERER", "/"))


LEGAL_DOCS = {
    "privacy": {
        "title": "Privacy Policy",
        "subtitle": "How Magical Love safeguards reader and author records",
        "paragraphs": [
            "Reading poems in Magical Love never requires signing in. When you choose to sign in to like a poem or leave a note, your private account information—including your email address, reading history, and saved bookmarks—is protected by strict server-side access controls accessible only to you and the book author.",
            "Publicly displayed information is limited to your display name on reader notes you choose to post, along with published poems and author details.",
            "You may update your reading preferences or request account deletion at any time from your Reader Dashboard.",
        ],
    },
    "terms": {
        "title": "Terms and Conditions",
        "subtitle": "Reading and publishing terms for Magical Love",
        "paragraphs": [
            "By signing in to Magical Love, you agree to respect intellectual property laws, maintain respectful discourse in reader notes, and avoid automated scraping or duplicate engagement abuse.",
            "The book author and administrators reserve the right to moderate notes or content that violate our Copyright Policy or Community Guidelines.",
        ],
    },
    "copyright": {
        "title": "Copyright Policy",
        "subtitle": "Original verses remain the exclusive property of their author",
        "paragraphs": [
            "All original poems published in Magical Love remain 100% the intellectual property of their author. Sharing via the built-in Poetry Postcard feature is welcomed and encouraged with attribution and link intact.",
            "Reproducing, republishing, or claiming poems from this book without attribution is strictly prohibited.",
        ],
    },
    "guidelines": {
        "title": "Community Guidelines",
        "subtitle": "Preserving a serene, respectful poetry book",
        "paragraphs": [
            "Magical Love is a quiet reading space. Notes and reflections left on poems should honor the emotional honesty of poetry with kindness.",
            "Hate speech, harassment, spam, or unattributed copying will result in content removal or account suspension.",
        ],
    },
}


def legal_view(request: HttpRequest, doc: str) -> HttpResponse:
    page = LEGAL_DOCS.get(doc)
    if not page:
        return redirect("legal", doc="privacy")
    return render(request, "pages/legal.html", {"doc_key": doc, "page": page})


# --- AUTHENTICATION (PURE DJANGO EMAIL/PASSWORD + OPTIONAL GOOGLE OAUTH) ---

def auth_view(request: HttpRequest) -> HttpResponse:
    if request.user.is_authenticated:
        return redirect("reader-dashboard")

    mode = request.GET.get("mode", "login")
    next_url = request.GET.get("next", "/reader/")

    if request.method == "POST":
        action = request.POST.get("action", "login")
        email = truncate_string(request.POST.get("email", "").lower(), 254)
        password = request.POST.get("password", "")

        if action == "register":
            display_name = truncate_string(request.POST.get("display_name", ""), 100)
            if not EMAIL_PATTERN.match(email) or len(password) < 10 or not display_name:
                messages.error(request, "Provide a valid email, name, and password (min 10 characters).")
                return render(request, "accounts/auth.html", {"mode": "register", "next_url": next_url})
            if User.objects.filter(email=email).exists():
                messages.error(request, "An account with this email already exists.")
                return render(request, "accounts/auth.html", {"mode": "login", "next_url": next_url})
            user = User.objects.create_user(
                email=email,
                password=password,
                display_name=display_name,
                username=sanitize_username(display_name),
                favorite_genres=["Love", "Hope"],
            )
            login(request, user, backend="django.contrib.auth.backends.ModelBackend")
            messages.success(request, "Welcome to Magical Love. Your reader library is ready.")
            return redirect(next_url or "/reader/")

        user = authenticate(request, username=email, password=password)
        if user is None:
            messages.error(request, "Invalid email or password.")
            return render(request, "accounts/auth.html", {"mode": "login", "next_url": next_url})
        if user.account_status == AccountStatus.SUSPENDED:
            messages.error(request, "This account has been suspended.")
            return render(request, "accounts/auth.html", {"mode": "login", "next_url": next_url})
        login(request, user)
        return redirect(next_url or "/reader/")

    return render(request, "accounts/auth.html", {"mode": mode, "next_url": next_url})


@require_POST
def logout_view(request: HttpRequest) -> HttpResponse:
    logout(request)
    messages.success(request, "You have signed out.")
    return redirect("home")


@login_required
@require_POST
def toggle_author_mode_view(request: HttpRequest) -> HttpResponse:
    if not is_platform_admin(request.user):
        return HttpResponseForbidden("Admin access required.")
    current = bool(request.session.get("author_mode", True))
    request.session["author_mode"] = not current
    return redirect(request.META.get("HTTP_REFERER", "/"))


# --- READER DASHBOARD ---

@login_required
def reader_dashboard_view(request: HttpRequest) -> HttpResponse:
    tab = request.GET.get("tab", "library")
    uid = request.user.pk

    if request.method == "POST":
        form_type = request.POST.get("form_type")
        if form_type == "profile":
            request.user.display_name = truncate_string(request.POST.get("display_name", ""), 100) or request.user.display_name
            request.user.username = sanitize_username(request.POST.get("username", request.user.username))
            request.user.bio = truncate_string(request.POST.get("bio", ""), 500)
            request.user.profile_image = truncate_string(request.POST.get("profile_image", ""), 1000)
            request.user.is_public = request.POST.get("is_public") == "on"
            request.user.updated_at = timezone.now()
            request.user.save()
            messages.success(request, "Your reader profile has been updated.")
            return redirect("/reader/?tab=profile")
        if form_type == "mark_all_read":
            Notification.objects.filter(recipient_id=uid, is_read=False).update(is_read=True)
            messages.success(request, "Notifications marked as read.")
            return redirect("/reader/?tab=notifications")
        if form_type == "author_apply":
            if request.POST.get("agreed_to_policies") != "on":
                messages.error(request, "Please agree to the publishing and copyright policies.")
                return redirect("/reader/?tab=apply")
            pen_name = truncate_string(request.POST.get("pen_name", ""), 100)
            full_name = truncate_string(request.POST.get("full_name_private", ""), 120)
            now = timezone.now()
            AuthorProfile.objects.update_or_create(
                uid=uid,
                defaults={
                    "user": request.user,
                    "pen_name": pen_name,
                    "username": sanitize_username(request.POST.get("username", pen_name)),
                    "biography": truncate_string(request.POST.get("biography", ""), 1200),
                    "country": truncate_string(request.POST.get("country", ""), 80),
                    "language": truncate_string(request.POST.get("language", "English"), 40) or "English",
                    "website": truncate_string(request.POST.get("website", ""), 300),
                    "approval_status": ApprovalStatus.PENDING,
                    "updated_at": now,
                },
            )
            AuthorApplicationPrivate.objects.update_or_create(
                uid=uid,
                defaults={
                    "user": request.user,
                    "full_name_private": full_name,
                    "email_private": request.user.email,
                    "pen_name": pen_name,
                    "agreed_to_policies": True,
                    "status": ApprovalStatus.PENDING,
                    "updated_at": now,
                },
            )
            messages.success(request, "Your author application has been submitted for review.")
            return redirect("/reader/?tab=apply")

    bookmarked_ids = list(Bookmark.objects.filter(reader_id=uid).values_list("poem_id", flat=True))
    liked_ids = list(Like.objects.filter(reader_id=uid).values_list("poem_id", flat=True))
    followed_ids = list(Follow.objects.filter(reader_id=uid).values_list("author_id", flat=True))
    history = ReadingHistory.objects.filter(reader_id=uid).order_by("-last_read_at")[:40]
    history_poems = {p.poem_id: p for p in Poem.objects.filter(poem_id__in=[h.poem_id for h in history])}
    for h in history:
        h.poem_obj = history_poems.get(h.poem_id)

    notifications = Notification.objects.filter(recipient_id=uid).order_by("-created_at")[:40]
    saved_poems = _attach_postcard_json(list(Poem.objects.filter(poem_id__in=bookmarked_ids)))
    liked_poems = _attach_postcard_json(list(Poem.objects.filter(poem_id__in=liked_ids)))
    followed_authors = AuthorProfile.objects.filter(uid__in=followed_ids)
    my_author_profile = AuthorProfile.objects.filter(uid=uid).first()

    return render(
        request,
        "dashboards/reader_dashboard.html",
        {
            "tab": tab,
            "saved_poems": saved_poems,
            "liked_poems": liked_poems,
            "followed_authors": followed_authors,
            "history": history,
            "notifications": notifications,
            "my_author_profile": my_author_profile,
            "liked_ids": set(liked_ids),
            "bookmarked_ids": set(bookmarked_ids),
        },
    )


# --- AUTHOR & BOOK STUDIO (ADMIN ONLY, MATCHING firestore.rules) ---

@login_required
def author_studio_view(request: HttpRequest) -> HttpResponse:
    if not is_platform_admin(request.user):
        return HttpResponseForbidden("Author Studio is reserved for the platform author.")

    tab = request.GET.get("tab", "overview")
    edit_id = request.GET.get("edit", "").strip()
    editing_poem = Poem.objects.filter(poem_id=edit_id).first() if edit_id else None

    if request.method == "POST":
        form_type = request.POST.get("form_type")
        now = timezone.now()

        if form_type == "save_poem":
            if request.POST.get("copyright_declaration") != "on":
                messages.error(request, "Please confirm the copyright declaration before saving.")
                return redirect("/studio/?tab=compose")
            existing_id = request.POST.get("existing_poem_id", "").strip()
            poem_id = existing_id or f"poem_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
            title = truncate_string(request.POST.get("title", ""), 160)
            content = request.POST.get("content", "")[:25000]
            if not title or not content.strip():
                messages.error(request, "Title and poem content are required.")
                return redirect("/studio/?tab=compose")
            raw_slug = request.POST.get("slug", "").strip().lower()
            slug = raw_slug if SLUG_PATTERN.match(raw_slug) else slugify_editorial(raw_slug or title)
            category = truncate_string(request.POST.get("category", "Love"), 60) or "Love"
            tags = [truncate_string(t, 40) for t in request.POST.get("tags", "").split(",") if t.strip()][:10] or [category]
            excerpt = request.POST.get("excerpt", "").strip() or extract_first_lines(content)

            defaults = {
                "author_id": request.user.pk,
                "author_pen_name": truncate_string(request.POST.get("author_pen_name", request.user.display_name), 100),
                "author_username": request.user.username,
                "title": title,
                "subtitle": truncate_string(request.POST.get("subtitle", ""), 200),
                "content": content,
                "excerpt": excerpt[:500],
                "intro": truncate_string(request.POST.get("intro", ""), 800),
                "category": category,
                "tags": tags,
                "language": truncate_string(request.POST.get("language", "English"), 40) or "English",
                "slug": slug[:160],
                "status": request.POST.get("status", PoemStatus.PUBLISHED),
                "comments_enabled": request.POST.get("comments_enabled") == "on",
                "copyright_declaration": True,
                "updated_at": now,
            }
            if existing_id:
                Poem.objects.filter(poem_id=existing_id).update(**defaults)
                messages.success(request, f'Updated "{title}".')
            else:
                Poem.objects.create(poem_id=poem_id, published_at=now, created_at=now, **defaults)
                messages.success(request, f'Published "{title}".')
            cache.delete("sv_public_library_v1")
            return redirect("/studio/?tab=poems")

        if form_type == "delete_poem":
            pid = request.POST.get("poem_id", "")
            Poem.objects.filter(poem_id=pid).delete()
            cache.delete("sv_public_library_v1")
            messages.success(request, "Poem deleted.")
            return redirect("/studio/?tab=poems")

        if form_type == "save_collection":
            col_id = f"col_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
            title = truncate_string(request.POST.get("title", ""), 160)
            desc = truncate_string(request.POST.get("description", ""), 1500)
            poem_ids = request.POST.getlist("poem_ids")[:100]
            if title and len(desc) >= 5:
                col = Collection.objects.create(
                    collection_id=col_id,
                    author_id=request.user.pk,
                    author_pen_name=request.user.display_name,
                    title=title,
                    subtitle=truncate_string(request.POST.get("subtitle", ""), 200),
                    description=desc,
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
                cache.delete("sv_public_library_v1")
                messages.success(request, f'Created collection "{title}".')
            return redirect("/studio/?tab=collections")

        if form_type == "save_book":
            SiteSettings.objects.update_or_create(
                setting_id="book",
                defaults={
                    "author_name": truncate_string(request.POST.get("author_name", "Vivek Sinha"), 120),
                    "author_subtitle": truncate_string(request.POST.get("author_subtitle", ""), 200),
                    "about_heading": truncate_string(request.POST.get("about_heading", "About the Author"), 140),
                    "about_bio": truncate_string(request.POST.get("about_bio", ""), 4000),
                    "book_brief": truncate_string(request.POST.get("book_brief", ""), 1000),
                    "linkedin_url": truncate_string(request.POST.get("linkedin_url", ""), 400),
                    "updated_at": now,
                },
            )
            cache.delete("sv_public_library_v1")
            messages.success(request, "Book & About settings saved.")
            return redirect("/studio/?tab=book")

    poems = Poem.objects.all().order_by("-created_at")
    collections = Collection.objects.all().order_by("-created_at")
    categories = Category.objects.all()
    book = SiteSettings.objects.filter(setting_id="book").first()
    stats = {
        "total_poems": poems.count(),
        "total_views": poems.aggregate(v=Sum("view_count"))["v"] or 0,
        "total_likes": poems.aggregate(l=Sum("like_count"))["l"] or 0,
        "total_shares": poems.aggregate(s=Sum("share_count"))["s"] or 0,
    }
    return render(
        request,
        "dashboards/author_studio.html",
        {
            "tab": tab,
            "poems": poems,
            "collections": collections,
            "categories": categories,
            "editing_poem": editing_poem,
            "book": book,
            "stats": stats,
        },
    )


# --- ANALYTICS & ADMIN DASHBOARDS ---

@login_required
def author_analytics_view(request: HttpRequest) -> HttpResponse:
    if not is_platform_admin(request.user):
        return HttpResponseForbidden("Analytics access is restricted to the platform author.")

    daily = list(AnalyticsDaily.objects.all().order_by("-day_key")[:30])
    visitors = AnalyticsVisitor.objects.all().order_by("-last_seen_at")[:50]
    totals = AnalyticsDaily.objects.aggregate(
        site_visits=Sum("site_visits"),
        poem_views=Sum("poem_views"),
        read_seconds=Sum("read_seconds"),
        share_count=Sum("share_count"),
        unique_sessions=Sum("unique_sessions"),
        returning_visits=Sum("returning_visits"),
    )
    top_poems = Poem.objects.all().order_by("-view_count", "-like_count")[:10]
    return render(
        request,
        "dashboards/author_analytics.html",
        {
            "daily": daily,
            "visitors": visitors,
            "totals": {k: int(v or 0) for k, v in totals.items()},
            "top_poems": top_poems,
            "total_visitors": AnalyticsVisitor.objects.count(),
            "total_view_rows": AnalyticsPoemView.objects.count(),
        },
    )


@login_required
def admin_dashboard_view(request: HttpRequest) -> HttpResponse:
    if not is_platform_admin(request.user):
        return HttpResponseForbidden("Administrator access required.")

    tab = request.GET.get("tab", "applications")

    if request.method == "POST":
        form_type = request.POST.get("form_type")
        now = timezone.now()

        if form_type == "review_author":
            uid = request.POST.get("uid", "")
            decision = request.POST.get("decision", "rejected")
            if decision in {ApprovalStatus.APPROVED, ApprovalStatus.REJECTED}:
                AuthorProfile.objects.filter(uid=uid).update(approval_status=decision, updated_at=now)
                AuthorApplicationPrivate.objects.filter(uid=uid).update(status=decision, updated_at=now)
                if decision == ApprovalStatus.APPROVED:
                    User.objects.filter(uid=uid).update(role=UserRole.AUTHOR, updated_at=now)
                Notification.objects.create(
                    notification_id=f"approval_{uid}_{int(time.time() * 1000)}",
                    recipient_id=uid,
                    type=NotificationType.AUTHOR_APPROVAL,
                    message=(
                        "Your author studio application has been approved."
                        if decision == ApprovalStatus.APPROVED
                        else "Your author application was not approved at this time."
                    ),
                    related_id=uid,
                    created_at=now,
                )
                cache.delete("sv_public_library_v1")
                messages.success(request, f"Application {decision}.")
            return redirect("/dashboard/admin/?tab=applications")

        if form_type == "toggle_user":
            uid = request.POST.get("uid", "")
            next_status = request.POST.get("account_status", AccountStatus.ACTIVE)
            User.objects.filter(uid=uid).update(
                account_status=next_status,
                is_active=(next_status == AccountStatus.ACTIVE),
                updated_at=now,
            )
            messages.success(request, "User status updated.")
            return redirect("/dashboard/admin/?tab=users")

        if form_type == "toggle_poem_flag":
            pid = request.POST.get("poem_id", "")
            field = request.POST.get("field", "")
            poem = Poem.objects.filter(poem_id=pid).first()
            if poem and field in {"is_featured", "is_daily_verse"}:
                setattr(poem, field, not getattr(poem, field))
                poem.updated_at = now
                poem.save(update_fields=[field, "updated_at"])
                cache.delete("sv_public_library_v1")
                messages.success(request, "Poem highlight updated.")
            return redirect("/dashboard/admin/?tab=poems")

        if form_type == "resolve_report":
            rid = request.POST.get("report_id", "")
            next_st = request.POST.get("status", ReportStatus.RESOLVED)
            Report.objects.filter(report_id=rid).update(status=next_st)
            messages.success(request, "Report status updated.")
            return redirect("/dashboard/admin/?tab=reports")

        if form_type == "create_category":
            name = truncate_string(request.POST.get("name", ""), 60)
            desc = truncate_string(request.POST.get("description", ""), 300)
            if name:
                slug = slugify_editorial(name, max_len=60)
                Category.objects.update_or_create(
                    category_id=f"cat_{slug}",
                    defaults={"name": name, "slug": slug, "description": desc},
                )
                cache.delete("sv_public_library_v1")
                messages.success(request, f'Category "{name}" saved.')
            return redirect("/dashboard/admin/?tab=categories")

        if form_type == "update_author_permissions":
            author_uid = request.POST.get("author_uid", "").strip()
            author_obj = AuthorProfile.objects.filter(uid=author_uid).first()
            if author_obj:
                perms = get_author_permissions(author_obj)
                perms.can_moderate_comments = request.POST.get("can_moderate_comments") == "on"
                perms.can_restrict_readers = request.POST.get("can_restrict_readers") == "on"
                perms.can_suspend_readers = request.POST.get("can_suspend_readers") == "on"
                perms.can_deactivate_readers = request.POST.get("can_deactivate_readers") == "on"
                perms.can_reinstate_readers = request.POST.get("can_reinstate_readers") == "on"
                perms.can_view_detailed_analytics = request.POST.get("can_view_detailed_analytics") == "on"
                perms.can_export_analytics = request.POST.get("can_export_analytics") == "on"
                perms.can_manage_account_requests = request.POST.get("can_manage_account_requests") == "on"
                try:
                    max_days = int(request.POST.get("max_suspension_days", "30"))
                except ValueError:
                    max_days = 30
                perms.max_suspension_days = max(1, min(max_days, 365))
                perms.updated_by_id = str(request.user.pk)
                perms.updated_at = now
                perms.save()
                log_author_audit(
                    author_id=author_obj.uid,
                    actor=request.user,
                    action="admin_permissions_update",
                    resource_type="author_permissions",
                    resource_id=author_obj.uid,
                    details={
                        "can_suspend_readers": perms.can_suspend_readers,
                        "can_deactivate_readers": perms.can_deactivate_readers,
                        "can_reinstate_readers": perms.can_reinstate_readers,
                        "max_suspension_days": perms.max_suspension_days,
                    },
                )
                messages.success(request, f"Updated permissions for {author_obj.pen_name}.")
            return redirect("/dashboard/admin/?tab=permissions")

        if form_type == "review_mod_request":
            req_id = request.POST.get("request_id", "").strip()
            decision = request.POST.get("status", ModerationRequestStatus.UNDER_REVIEW)
            admin_notes = truncate_string(request.POST.get("admin_notes", ""), 1000)
            allowed_statuses = {c[0] for c in ModerationRequestStatus.choices}
            mreq = ModerationRequest.objects.filter(request_id=req_id).first()
            if mreq and decision in allowed_statuses:
                mreq.status = decision
                mreq.admin_notes = admin_notes
                mreq.reviewed_by_id = str(request.user.pk)
                mreq.reviewed_at = now
                mreq.updated_at = now
                mreq.save(update_fields=["status", "admin_notes", "reviewed_by_id", "reviewed_at", "updated_at"])
                log_moderation_action(
                    actor=request.user,
                    action=f"mod_request_{decision}",
                    target_type="moderation_request",
                    target_id=mreq.request_id,
                    target_reader_id=mreq.target_reader_id,
                    poem_id=mreq.target_poem_id,
                    reason=admin_notes,
                )
                log_author_audit(
                    author_id=mreq.author_id,
                    actor=request.user,
                    action=f"mod_request_{decision}",
                    resource_type="moderation_request",
                    resource_id=mreq.request_id,
                    details={"admin_notes": admin_notes},
                )
                Notification.objects.create(
                    notification_id=f"mreq_res_{mreq.request_id}_{int(time.time() * 1000)}",
                    recipient_id=mreq.author_id,
                    type=NotificationType.MODERATION_ACTION,
                    message=f"Admin updated your moderation request ({mreq.get_request_type_display()}) to {mreq.get_status_display()}.",
                    related_id=mreq.request_id,
                    created_at=now,
                )
                messages.success(request, "Moderation request updated.")
            return redirect("/dashboard/admin/?tab=moderation")

    approved_authors = list(AuthorProfile.objects.filter(approval_status=ApprovalStatus.APPROVED).order_by("pen_name")[:100])
    author_permission_rows = [
        {"author": a, "perms": get_author_permissions(a)} for a in approved_authors
    ]

    return render(
        request,
        "dashboards/admin_dashboard.html",
        {
            "tab": tab,
            "applications": AuthorApplicationPrivate.objects.all()[:100],
            "users": User.objects.all()[:100],
            "poems": Poem.objects.all().order_by("-created_at")[:100],
            "reports": Report.objects.all()[:100],
            "categories": Category.objects.all()[:60],
            "contacts": ContactMessage.objects.all()[:100],
            "subscribers": NewsletterSubscriber.objects.all()[:200],
            "author_permission_rows": author_permission_rows,
            "mod_requests": ModerationRequest.objects.all().order_by("-created_at")[:100],
            "audit_logs": AuthorAuditLog.objects.all().order_by("-created_at")[:100],
            "mod_actions": ModerationAction.objects.all().order_by("-created_at")[:100],
        },
    )


# --- ERROR PAGES ---

def custom_403_view(request, exception=None):
    return render(request, "base/error.html", {"code": 403, "title": "Access Restricted", "message": "You do not have permission to open this page."}, status=403)


def custom_404_view(request, exception=None):
    return render(request, "base/error.html", {"code": 404, "title": "Page Not Found", "message": "This verse may have been moved or unpublished."}, status=404)


def custom_500_view(request):
    return render(request, "base/error.html", {"code": 500, "title": "Unexpected Error", "message": "Something interrupted the reading room. Please try again in a moment."}, status=500)
