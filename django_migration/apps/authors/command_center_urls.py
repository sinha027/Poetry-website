"""URL routes for the Magical Love Author Command Center (13 modules)."""
from django.urls import path

from . import command_center_views as cc

urlpatterns = [
    path("", cc.overview_view, name="author-cc-home"),
    path("dashboard/", cc.overview_view, name="author-cc-overview"),
    path("poems/", cc.my_poems_view, name="author-cc-poems"),
    path("poems/analytics/", cc.poem_analytics_index_view, name="author-cc-poem-analytics-index"),
    path("poems/<str:poem_id>/analytics/", cc.poem_analytics_detail_view, name="author-cc-poem-analytics"),
    path("analytics/", cc.reader_analytics_view, name="author-cc-analytics"),
    path("interactions/", cc.interactions_view, name="author-cc-interactions"),
    path("comments/", cc.comments_moderation_view, name="author-cc-comments"),
    path("followers/", cc.followers_view, name="author-cc-followers"),
    path("readers/", cc.reader_management_view, name="author-cc-readers"),
    path("collections/", cc.collections_manage_view, name="author-cc-collections"),
    path("profile/", cc.profile_manage_view, name="author-cc-profile"),
    path("notifications/", cc.notifications_view, name="author-cc-notifications"),
    path("reports/", cc.reports_view, name="author-cc-reports"),
    path("reports/export/csv/", cc.export_csv_view, name="author-cc-export-csv"),
    path("reports/export/pdf/", cc.export_pdf_view, name="author-cc-export-pdf"),
    path("settings/", cc.settings_view, name="author-cc-settings"),
]
