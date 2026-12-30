from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CategoryViewSet, CollectionViewSet, PoemViewSet

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="categories")
router.register("poems", PoemViewSet, basename="poems")
router.register("collections", CollectionViewSet, basename="collections")

urlpatterns = [
    path("", include(router.urls)),
]
