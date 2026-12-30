#!/usr/bin/env python3
"""Read-only export of all 20 Cloud Firestore collections to JSON + SHA-256 manifest.

SAFETY GUARANTEES:
- Strictly read-only: performs ONLY `.stream()` reads on Firestore.
- Never modifies, overwrites, or deletes any document in Firebase.
- Preserves exact document IDs, nested objects, arrays, and UTC ISO timestamps.
- Produces `manifest.json` with record counts, key counter sums, and SHA-256 hashes.

Usage:
    export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
    python scripts/export_firestore_to_json.py --output-dir ./exports/run_01
    python scripts/export_firestore_to_json.py --output-dir ./exports/dry --dry-run
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ALL_COLLECTIONS: tuple[str, ...] = (
    "admins",
    "siteSettings",
    "users",
    "authorProfiles",
    "authorApplications",
    "categories",
    "poems",
    "collections",
    "bookmarks",
    "likes",
    "follows",
    "readingHistory",
    "comments",
    "notifications",
    "reports",
    "newsletterSubscribers",
    "contactMessages",
    "analyticsVisitors",
    "analyticsPoemViews",
    "analyticsDaily",
)

COUNTER_FIELDS: dict[str, tuple[str, ...]] = {
    "poems": ("viewCount", "likeCount", "bookmarkCount", "shareCount"),
    "authorProfiles": ("followerCount",),
    "analyticsVisitors": ("visitCount", "totalReadSeconds"),
    "analyticsPoemViews": ("viewCount", "readSeconds", "returnVisits"),
    "analyticsDaily": ("siteVisits", "poemViews", "readSeconds", "shareCount", "uniqueSessions", "returningVisits"),
}


def serialize_value(value: Any) -> Any:
    """Convert Firestore SDK types (DatetimeWithNanoseconds, GeoPoint, DocumentReference, bytes) safely."""
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, datetime):
        dt = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    if isinstance(value, list):
        return [serialize_value(v) for v in value]
    if isinstance(value, dict):
        return {str(k): serialize_value(v) for k, v in value.items()}
    if hasattr(value, "isoformat"):
        return value.isoformat()
    if hasattr(value, "path"):
        return f"__ref__:{value.path}"
    if hasattr(value, "latitude") and hasattr(value, "longitude"):
        return {"latitude": value.latitude, "longitude": value.longitude}
    if isinstance(value, bytes):
        import base64

        return {"__bytes_b64__": base64.b64encode(value).decode("ascii")}
    return str(value)


def export_collections(project_id: str, database_id: str, output_dir: Path, dry_run: bool) -> None:
    import firebase_admin
    from firebase_admin import credentials, firestore

    cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if not firebase_admin._apps:
        if cred_path:
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred, {"projectId": project_id})
        else:
            firebase_admin.initialize_app(options={"projectId": project_id})

    # Named Firestore database used by AI Studio app
    client = firestore.client(database_id=database_id) if database_id else firestore.client()

    if not dry_run:
        output_dir.mkdir(parents=True, exist_ok=True)

    manifest: dict[str, Any] = {
        "exportedAt": datetime.now(timezone.utc).isoformat(),
        "projectId": project_id,
        "databaseId": database_id,
        "dryRun": dry_run,
        "collections": {},
    }

    for col_name in ALL_COLLECTIONS:
        records: list[dict[str, Any]] = []
        counter_sums: dict[str, int] = {k: 0 for k in COUNTER_FIELDS.get(col_name, ())}

        for snap in client.collection(col_name).stream():
            raw = snap.to_dict() or {}
            serialized = serialize_value(raw)
            records.append({"_id": snap.id, "data": serialized})
            for counter_key in counter_sums:
                val = raw.get(counter_key, 0)
                if isinstance(val, (int, float)):
                    counter_sums[counter_key] += int(val)

        records.sort(key=lambda r: r["_id"])
        payload_bytes = json.dumps(records, ensure_ascii=False, indent=2, sort_keys=True).encode("utf-8")
        sha256 = hashlib.sha256(payload_bytes).hexdigest()

        manifest["collections"][col_name] = {
            "count": len(records),
            "sha256": sha256,
            "counterSums": counter_sums,
        }

        if not dry_run:
            target = output_dir / f"{col_name}.json"
            target.write_bytes(payload_bytes)
        print(f"[{'DRY-RUN' if dry_run else 'EXPORTED'}] {col_name}: {len(records)} docs (sha256={sha256[:12]}...)")

    if not dry_run:
        manifest_path = output_dir / "manifest.json"
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Manifest saved to: {manifest_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Read-only export of all 20 Firestore collections.")
    parser.add_argument(
        "--project-id",
        default=os.getenv("FIREBASE_PROJECT_ID", "forward-expanse-56t0w"),
        help="GCP / Firebase project ID.",
    )
    parser.add_argument(
        "--database-id",
        default=os.getenv("FIREBASE_FIRESTORE_DATABASE_ID", "ai-studio-9222bd67-eb3b-484e-9bbe-71c1a9d23bd7"),
        help="Cloud Firestore database ID.",
    )
    parser.add_argument(
        "--output-dir",
        default="./exports/latest",
        help="Directory to write JSON files and manifest.json.",
    )
    parser.add_argument("--dry-run", action="store_true", help="Count and hash without writing files.")
    args = parser.parse_args()
    export_collections(args.project_id, args.database_id, Path(args.output_dir), args.dry_run)


if __name__ == "__main__":
    main()
