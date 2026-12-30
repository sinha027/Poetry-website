"""Tests for Firestore JSON -> Django ORM importer idempotency, dry-run rollback, and validation."""
from __future__ import annotations

import hashlib
import json
import tempfile
from pathlib import Path

from django.test import TestCase

from apps.poetry.models import Poem
from scripts.import_json_to_django import import_all
from scripts.validate_migration import validate


class MigrationScriptsTest(TestCase):
    def _write_minimal_export(self, tmp: Path) -> None:
        poems = [
            {
                "_id": "poem_export_01",
                "data": {
                    "poemId": "poem_export_01",
                    "authorId": "uid_exp_author",
                    "authorPenName": "Exported Poet",
                    "title": "Preserved Verse",
                    "content": "First line\nSecond line",
                    "slug": "preserved-verse",
                    "status": "published",
                    "viewCount": 14,
                    "likeCount": 3,
                    "bookmarkCount": 2,
                    "shareCount": 1,
                    "createdAt": "2025-04-01T10:00:00+00:00",
                    "updatedAt": "2025-04-02T12:00:00+00:00",
                },
            }
        ]
        raw = json.dumps(poems, ensure_ascii=False, indent=2, sort_keys=True).encode("utf-8")
        (tmp / "poems.json").write_bytes(raw)
        manifest = {
            "collections": {
                "poems": {
                    "count": 1,
                    "sha256": hashlib.sha256(raw).hexdigest(),
                    "counterSums": {"viewCount": 14, "likeCount": 3, "bookmarkCount": 2, "shareCount": 1},
                }
            }
        }
        (tmp / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")

    def test_dry_run_rolls_back_and_idempotent_import_matches_manifest(self):
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            self._write_minimal_export(tmp)

            # Dry run leaves DB completely empty
            import_all(tmp, dry_run=True)
            self.assertEqual(Poem.objects.count(), 0)

            # Two consecutive imports produce exact same 1 record & preserved timestamp
            import_all(tmp, dry_run=False)
            import_all(tmp, dry_run=False)
            self.assertEqual(Poem.objects.count(), 1)
            poem = Poem.objects.get(poem_id="poem_export_01")
            self.assertEqual(poem.view_count, 14)
            self.assertEqual(poem.created_at.year, 2025)
            self.assertEqual(poem.created_at.month, 4)

            # Validation script returns exit code 0
            self.assertEqual(validate(tmp), 0)
