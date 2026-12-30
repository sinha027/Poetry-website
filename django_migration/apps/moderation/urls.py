from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import ContactMessageViewSet, NewsletterSubscriberViewSet, ReportViewSet

router = DefaultRouter()
router.register("reports", ReportViewSet, basename="reports")
router.register("newsletter-subscribers", NewsletterSubscriberViewSet, basename="newsletter-subscribers")
router.register("contact-messages", ContactMessageViewSet, basename="contact-messages")

urlpatterns = [
    path("", include(router.urls)),
]
