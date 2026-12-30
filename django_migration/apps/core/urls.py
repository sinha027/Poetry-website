from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AdminDashboardSummaryView, AdminRecordViewSet, BookSettingsView

router = DefaultRouter()
router.register("admins", AdminRecordViewSet, basename="admins")

urlpatterns = [
    path("site-settings/book/", BookSettingsView.as_view(), name="site-settings-book"),
    path("admin/dashboard/", AdminDashboardSummaryView.as_view(), name="admin-dashboard"),
    path("", include(router.urls)),
]
