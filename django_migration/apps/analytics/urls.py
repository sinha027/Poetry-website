from django.urls import path

from .views import (
    AnalyticsPoemViewEndpoint,
    AnalyticsReadTimeView,
    AnalyticsShareView,
    AnalyticsVisitView,
    AuthorAnalyticsCsvExportView,
    AuthorAnalyticsDashboardView,
    PoemShareDetailAnalyticsView,
    SessionOpenAnalyticsView,
    SessionUpdateAnalyticsView,
)

urlpatterns = [
    path("analytics/visit/", AnalyticsVisitView.as_view(), name="analytics-visit"),
    path("analytics/poem-view/", AnalyticsPoemViewEndpoint.as_view(), name="analytics-poem-view"),
    path("analytics/read-time/", AnalyticsReadTimeView.as_view(), name="analytics-read-time"),
    path("analytics/share/", AnalyticsShareView.as_view(), name="analytics-share"),
    path("analytics/session/open/", SessionOpenAnalyticsView.as_view(), name="analytics-session-open"),
    path("analytics/session/update/", SessionUpdateAnalyticsView.as_view(), name="analytics-session-update"),
    path("analytics/poem-share/", PoemShareDetailAnalyticsView.as_view(), name="analytics-poem-share"),
    path("admin/analytics/", AuthorAnalyticsDashboardView.as_view(), name="admin-analytics"),
    path("admin/analytics/export-csv/", AuthorAnalyticsCsvExportView.as_view(), name="admin-analytics-csv"),
]
