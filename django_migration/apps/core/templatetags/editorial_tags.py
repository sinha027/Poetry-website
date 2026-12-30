"""Editorial template filters mirroring `src/lib/utils.ts` and `src/lib/analytics.ts`."""
from __future__ import annotations

import json

from django import template

from apps.core.utils import estimate_reading_time, extract_first_lines

register = template.Library()


@register.filter
def reading_time(content: str) -> str:
    mins = estimate_reading_time(content or "")
    return f"{mins} min read"


@register.filter
def first_lines(content: str, line_count: int = 4) -> str:
    return extract_first_lines(content or "", int(line_count))


@register.filter
def format_duration(seconds: int | float) -> str:
    total = max(0, int(seconds or 0))
    if total < 60:
        return f"{total}s"
    mins, secs = divmod(total, 60)
    if mins < 60:
        return f"{mins}m {secs}s"
    hrs, rem = divmod(mins, 60)
    return f"{hrs}h {rem}m"


@register.filter
def initials(name: str) -> str:
    parts = [p for p in (name or "").strip().split() if p]
    if not parts:
        return "ML"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return f"{parts[0][0]}{parts[-1][0]}".upper()


@register.filter
def paragraphs(text: str) -> list[str]:
    return [p.strip() for p in (text or "").split("\n\n") if p.strip()]


@register.filter
def json_attr(value) -> str:
    return json.dumps(value, ensure_ascii=False)


@register.filter
def in_set(value, container) -> bool:
    if not container:
        return False
    return value in container
