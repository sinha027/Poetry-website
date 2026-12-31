"""Root URL configuration for standalone Django + HTML5 + Tailwind CSS website.

Zero React / Vite SPA fallback — every route renders a real Django HTML template
or serves a versioned DRF API endpoint under `/api/v1/`.
"""
from __future__ import annotations

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.core import web_views
from apps.core.views import HealthCheckView, PublicLibraryView

handler403 = "apps.core.web_views.custom_403_view"
handler404 = "apps.core.web_views.custom_404_view"
handler500 = "apps.core.web_views.custom_500_view"

urlpatterns = [
    # --- HTML5 Website Pages ---
    path("", web_views.home_view, name="home"),
    path("read/", web_views.vertical_reader_view, name="vertical-reader"),
    path("read/<slug:slug>/", web_views.vertical_reader_view, name="vertical-reader-slug"),
    path("explore/", web_views.explore_view, name="explore"),
    path("categories/", web_views.categories_view, name="categories"),
    path("daily-verse/", web_views.daily_verse_view, name="daily-verse"),
    path("collections/", web_views.collections_view, name="collections"),
    path("collections/<str:collection_id>/", web_views.collection_detail_view, name="collection-detail"),
    path("poems/<slug:slug>/", web_views.poem_detail_view, name="poem-detail"),
    path("authors/", web_views.authors_view, name="authors"),
    path("authors/<str:username>/", web_views.author_profile_view, name="author-profile"),
    path("about/", web_views.about_view, name="about"),
    path("contact/", web_views.contact_view, name="contact"),
    path("newsletter/subscribe/", web_views.newsletter_subscribe_view, name="newsletter-subscribe"),
    path("legal/<str:doc>/", web_views.legal_view, name="legal"),

    # --- Authentication & Dashboards ---
    path("auth/", web_views.auth_view, name="auth"),
    path("auth/logout/", web_views.logout_view, name="logout"),
    path("author-mode/toggle/", web_views.toggle_author_mode_view, name="toggle-author-mode"),
    path("reader/", web_views.reader_dashboard_view, name="reader-dashboard"),
    path("studio/", web_views.author_studio_view, name="author-studio"),
    path("studio/analytics/", web_views.author_analytics_view, name="author-analytics"),
    path("author/", include("apps.authors.command_center_urls")),
    path("dashboard/admin/", web_views.admin_dashboard_view, name="admin-dashboard-page"),

    # --- Operations & Docs ---
    path("admin/", admin.site.urls),
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-docs"),

    # --- REST APIs (used by Vanilla JS interactions & integrations) ---
    path("api/v1/public-library/", PublicLibraryView.as_view(), name="public-library"),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/", include("apps.authentication.urls")),
    path("api/v1/", include("apps.authors.urls")),
    path("api/v1/", include("apps.poetry.urls")),
    path("api/v1/", include("apps.engagement.urls")),
    path("api/v1/", include("apps.moderation.urls")),
    path("api/v1/", include("apps.analytics.urls")),
]

# Enable django-allauth Google OAuth URLs only when credentials are configured
if getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "") and getattr(settings, "GOOGLE_OAUTH_SECRET", ""):
    urlpatterns.append(path("accounts/", include("allauth.urls")))

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
