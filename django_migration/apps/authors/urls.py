from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AuthorApplicationPrivateViewSet, AuthorProfileViewSet

router = DefaultRouter()
router.register("authors", AuthorProfileViewSet, basename="authors")
router.register("author-applications", AuthorApplicationPrivateViewSet, basename="author-applications")

urlpatterns = [
    path("", include(router.urls)),
]
