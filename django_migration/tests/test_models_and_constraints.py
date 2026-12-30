"""Model validation, regex parity, enum bounds, and deterministic ID tests."""
from __future__ import annotations

from django.core.exceptions import ValidationError
from django.test import TestCase

from apps.analytics.models import AnalyticsDaily, AnalyticsVisitor
from apps.core.utils import (
    clamp_read_delta,
    estimate_reading_time,
    sanitize_username,
    slugify_editorial,
)
from apps.poetry.models import Poem


class EditorialHelpersAndConstraintsTest(TestCase):
    def test_reading_time_matches_typescript_formula(self):
        self.assertEqual(estimate_reading_time(""), 1)
        self.assertEqual(estimate_reading_time("word " * 130), 1)
        self.assertEqual(estimate_reading_time("word " * 131), 2)

    def test_slugify_and_username_sanitization(self):
        self.assertEqual(slugify_editorial("Whispers of the Moon!"), "whispers-of-the-moon")
        self.assertEqual(sanitize_username("a"), "poet_a")
        self.assertEqual(sanitize_username("Vivek Sinha!"), "VivekSinha")

    def test_analytics_delta_clamping(self):
        self.assertEqual(clamp_read_delta(0), 1)
        self.assertEqual(clamp_read_delta(-10), 1)
        self.assertEqual(clamp_read_delta(42.9), 42)
        self.assertEqual(clamp_read_delta(9999), 300)

    def test_day_key_and_visitor_validators(self):
        bad_daily = AnalyticsDaily(day_key="invalid-date")
        with self.assertRaises(ValidationError):
            bad_daily.full_clean()

        bad_visitor = AnalyticsVisitor(visitor_id="short")
        with self.assertRaises(ValidationError):
            bad_visitor.full_clean()

    def test_poem_preserves_multiline_stanzas(self):
        stanza = "Line one\nLine two\n\nStanza two line one"
        poem = Poem.objects.create(
            poem_id="poem_test_stanza",
            author_id="author_test_1",
            author_pen_name="Test Poet",
            title="Stanza Test",
            content=stanza,
            slug="stanza-test",
            copyright_declaration=True,
        )
        poem.refresh_from_db()
        self.assertEqual(poem.content, stanza)
