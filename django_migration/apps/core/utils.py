"""Shared editorial helpers ported verbatim from `src/lib/utils.ts` and `src/lib/analytics.ts`."""
from __future__ import annotations

import math
import re
from datetime import datetime, timezone

BOOTSTRAP_ADMIN_EMAIL = "viveksinha8961@gmail.com"
SESSION_TIMEOUT_MS = 30 * 60 * 1000
ACTIVE_IDLE_LIMIT_MS = 60 * 1000
FLUSH_INTERVAL_MS = 20 * 1000
MAX_DELTA_SECONDS = 300


def truncate_string(value: str | None, max_len: int) -> str:
    """Trim whitespace and cap string length cleanly."""
    if value is None:
        return ""
    return str(value).strip()[:max_len]


def slugify_editorial(value: str, max_len: int = 160) -> str:
    """Match TypeScript `slugify()` behavior for poems, categories, and collections."""
    cleaned = re.sub(r"[^a-z0-9\s-]", "", (value or "").lower().strip())
    cleaned = re.sub(r"[\s_-]+", "-", cleaned).strip("-")
    if len(cleaned) < 2:
        cleaned = f"verse-{cleaned or 'entry'}"
    return cleaned[:max_len]


def sanitize_username(value: str) -> str:
    """Match TypeScript `sanitizeUsername()` behavior (2-40 chars)."""
    cleaned = re.sub(r"[^a-zA-Z0-9_-]", "", (value or "").strip())
    if len(cleaned) < 2:
        cleaned = f"poet_{cleaned or 'reader'}"
    return cleaned[:40]


def estimate_reading_time(content: str) -> int:
    """Match TypeScript `estimateReadingTime()`: max(1, ceil(words / 130))."""
    words = len([w for w in (content or "").split() if w])
    return max(1, math.ceil(words / 130))


def extract_first_lines(content: str, line_count: int = 4, max_len: int = 500) -> str:
    """Auto-generate poem excerpt preserving non-empty opening lines."""
    lines = [line for line in (content or "").splitlines() if line.strip()]
    return "\n".join(lines[:line_count])[:max_len]


def get_today_day_key(dt: datetime | None = None) -> str:
    """Return UTC YYYY-MM-DD key matching `getTodayDayKey()`."""
    now = dt.astimezone(timezone.utc) if dt else datetime.now(timezone.utc)
    return now.strftime("%Y-%m-%d")


def clamp_read_delta(delta_seconds: float | int) -> int:
    """Clamp active reading time delta to [1, 300] seconds."""
    return max(1, min(MAX_DELTA_SECONDS, int(math.floor(float(delta_seconds)))))


def build_composite_id(left: str, right: str) -> str:
    """Deterministic Firestore composite document ID pattern: `{left}_{right}`."""
    return f"{left}_{right}"
