from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    CommentModerationViewSet,
    NotificationViewSet,
    PoemCommentsView,
    RecordHistoryView,
    ToggleBookmarkView,
    ToggleFollowView,
    ToggleLikeView,
)

router = DefaultRouter()
router.register("comments", CommentModerationViewSet, basename="comments")
router.register("notifications", NotificationViewSet, basename="notifications")

urlpatterns = [
    path("poems/<str:poem_id>/bookmark/", ToggleBookmarkView.as_view(), name="poem-bookmark-toggle"),
    path("poems/<str:poem_id>/like/", ToggleLikeView.as_view(), name="poem-like-toggle"),
    path("poems/<str:poem_id>/read/", RecordHistoryView.as_view(), name="poem-record-history"),
    path("poems/<str:poem_id>/comments/", PoemCommentsView.as_view(), name="poem-comments"),
    path("authors/<str:author_uid>/follow/", ToggleFollowView.as_view(), name="author-follow-toggle"),
    path("", include(router.urls)),
]
