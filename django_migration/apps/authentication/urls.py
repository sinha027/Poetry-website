from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AdminUserViewSet, MeActivityView, MeIsAdminView, MeProfileView

router = DefaultRouter()
router.register("admin/users", AdminUserViewSet, basename="admin-users")

urlpatterns = [
    path("me/", MeProfileView.as_view(), name="me-profile"),
    path("me/is-admin/", MeIsAdminView.as_view(), name="me-is-admin"),
    path("me/activity/", MeActivityView.as_view(), name="me-activity"),
    path("", include(router.urls)),
]
