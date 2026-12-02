#!/usr/bin/env python3
"""Apply verified official links to an existing dossier.

The AI lookup publishes a *new* dossier when a visitor confirms a preview. An
existing draft written before the verification pass (or any record an operator
wants to refresh) can be brought up to date with the links the deployed lookup
itself verifies: this script asks the live API for the model, then patches only
the link fields of the named Firestore document.

    python3 scripts/apply_verified_links.py makita-dga504z "Makita DGA504Z"

Needs: `gcloud` signed in to an account that may write the database, and the
live deployment answering /api/products/lookup. Only the fields below are
touched; specs, summary, provenance and every other human edit stay as they are.
"""
from __future__ import annotations

import json
import subprocess
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

SITE = "https://portal.82shops.com"
PROJECT = "korea-realestate-82shops"
DATABASE = "ai-studio-11a62df7-8a91-4be1-884a-d73451cc15ac"
LINK_FIELDS = [
    "officialPageUrl",
    "documents",
    "sourceUrls",
    "imageUrl",
    "imageAttribution",
    "lastVerifiedDate",
    "updatedAt",
]


def typed(value):
    if isinstance(value, bool):
        return {"booleanValue": value}
    if isinstance(value, str):
        return {"stringValue": value}
    if isinstance(value, (int, float)):
        return {"doubleValue": value}
    if isinstance(value, list):
        return {"arrayValue": {"values": [typed(item) for item in value]}}
    if isinstance(value, dict):
        return {"mapValue": {"fields": {k: typed(v) for k, v in value.items() if v is not None}}}
    return {"nullValue": None}


def post_json(url: str, body: dict, timeout: int = 240) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(body).encode(),
        # Cloudflare in front of the site refuses urllib's own agent.
        headers={
            "Content-Type": "application/json",
            "User-Agent": "Mozilla/5.0 (compatible; 82shops-ops/1.0; +https://portal.82shops.com/methodology)",
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode())


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    product_id, query = sys.argv[1], sys.argv[2]

    print(f"· lookup for {query!r} on the live deployment …", flush=True)
    lookup = post_json(f"{SITE}/api/products/lookup", {"query": query, "lang": "en"})
    draft = lookup.get("draft") or {}
    if not lookup.get("found") or not draft:
        print("× the live lookup found nothing; nothing was written")
        return 1

    documents = draft.get("documents") or []
    print(f"· verified page: {draft.get('officialPageUrl') or '(none)'}")
    print(f"· verified documents: {len(documents)}")
    for doc in documents:
        print(f"    - {doc.get('type')} | {doc.get('title')} | {doc.get('url')}")
    print(f"· verified image: {draft.get('imageUrl') or '(none)'}")

    fields = {
        "officialPageUrl": draft.get("officialPageUrl", ""),
        "documents": documents,
        "sourceUrls": draft.get("sourceUrls", []),
        "lastVerifiedDate": datetime.now(timezone.utc).astimezone().date().isoformat(),
        "updatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    }
    if draft.get("imageUrl"):
        fields["imageUrl"] = draft["imageUrl"]
        fields["imageAttribution"] = draft.get("imageAttribution", "")

    token = subprocess.run(
        ["gcloud", "auth", "print-access-token"], capture_output=True, text=True, check=True
    ).stdout.strip()

    mask = "&".join(f"updateMask.fieldPaths={name}" for name in LINK_FIELDS)
    url = (
        f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/"
        f"{urllib.parse.quote(DATABASE, safe='')}/documents/products/"
        f"{urllib.parse.quote(product_id, safe='')}?{mask}"
    )
    payload = {"fields": {name: typed(value) for name, value in fields.items()}}
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        method="PATCH",
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        body = json.loads(response.read().decode())
    updated = body.get("fields", {}).get("updateTime", {}).get("timestampValue")
    print(f"· patched products/{product_id} (updateTime={updated})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
