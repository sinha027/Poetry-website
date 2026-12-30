from __future__ import annotations

import time
import uuid

from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.core.permissions import IsActiveAuthenticated, IsPlatformAdmin

from .models import ContactMessage, NewsletterSubscriber, Report, ReportStatus
from .serializers import (
    ContactMessageSerializer,
    NewsletterSubscriberSerializer,
    ReportSerializer,
)


class ReportViewSet(viewsets.ModelViewSet):
    """Authenticated users can submit reports; only admins can list/inspect/resolve them."""

    queryset = Report.objects.all()
    serializer_class = ReportSerializer

    def get_permissions(self):
        if self.action == "create":
            return [IsActiveAuthenticated()]
        return [IsPlatformAdmin()]

    def perform_create(self, serializer):
        report_id = f"rep_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:5]}"
        serializer.save(
            report_id=report_id,
            reporter_id=self.request.user.pk,
            status=ReportStatus.OPEN,
            created_at=timezone.now(),
        )

    @action(detail=True, methods=["patch"], url_path="status", permission_classes=[IsPlatformAdmin])
    def resolve(self, request, pk=None):
        report = self.get_object()
        next_status = str(request.data.get("status", ""))
        if next_status not in {
            ReportStatus.OPEN,
            ReportStatus.REVIEWED,
            ReportStatus.RESOLVED,
            ReportStatus.DISMISSED,
        }:
            return Response({"error": "Invalid report status."}, status=status.HTTP_400_BAD_REQUEST)
        report.status = next_status
        report.save(update_fields=["status"])
        return Response(ReportSerializer(report).data)


class NewsletterSubscriberViewSet(viewsets.ModelViewSet):
    """Public create (throttled); admin-only read/delete (strict PII protection)."""

    queryset = NewsletterSubscriber.objects.all()
    serializer_class = NewsletterSubscriberSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_forms"

    def get_permissions(self):
        if self.action == "create":
            return [permissions.AllowAny()]
        return [IsPlatformAdmin()]

    def perform_create(self, serializer):
        sub_id = f"sub_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:4]}"
        serializer.save(subscriber_id=sub_id, subscribed_at=timezone.now())


class ContactMessageViewSet(viewsets.ModelViewSet):
    """Public create (throttled); admin-only read/delete (strict PII protection)."""

    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_forms"

    def get_permissions(self):
        if self.action == "create":
            return [permissions.AllowAny()]
        return [IsPlatformAdmin()]

    def perform_create(self, serializer):
        msg_id = f"msg_{int(time.time() * 1000):x}_{uuid.uuid4().hex[:4]}"
        serializer.save(message_id=msg_id, created_at=timezone.now())
