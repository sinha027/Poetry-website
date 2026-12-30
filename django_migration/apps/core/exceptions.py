"""Consistent DRF exception handler with safe public error messages."""
from __future__ import annotations

from rest_framework.response import Response
from rest_framework.views import exception_handler


def editorial_exception_handler(exc: Exception, context: dict) -> Response | None:
    response = exception_handler(exc, context)
    if response is None:
        return None
    if isinstance(response.data, dict) and "detail" in response.data:
        response.data = {
            "error": str(response.data["detail"]),
            "status_code": response.status_code,
        }
    return response
