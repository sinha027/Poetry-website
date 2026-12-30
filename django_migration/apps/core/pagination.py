"""Pagination classes honoring existing Firestore query limits."""
from __future__ import annotations

from rest_framework.pagination import PageNumberPagination


class EditorialPageNumberPagination(PageNumberPagination):
    page_size = 60
    page_size_query_param = "page_size"
    max_page_size = 200
