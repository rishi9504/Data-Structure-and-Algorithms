#!/usr/bin/env python3
"""Build a categorized, read-only Python catalogue from the dedicated LeetCode repo."""
from __future__ import annotations

import json
import re
import tempfile
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPOSITORY = "rishi9504/Leetcode"
BRANCH = "main"
APP_ROOT = Path(__file__).resolve().parents[1]
OUTPUT = APP_ROOT / "src" / "data" / "catalog.json"


def fetch_text(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "dsa-knowledge-map-catalog-importer"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read().decode("utf-8")


def first_method(code: str) -> tuple[str, str, bool]:
    class_match = re.search(r"(?m)^class\s+([A-Za-z_]\w*)\b", code)
    class_name = class_match.group(1) if class_match else ""
    methods = re.findall(r"(?m)^\s+def\s+([A-Za-z_]\w*)\s*\(", code)
    method_name = next((name for name in methods if not name.startswith("__") and name != "__init__"), "")
    return class_name, method_name, class_name == "Solution" and bool(method_name)


def as_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()]


def main() -> None:
    api_root = f"https://api.github.com/repos/{REPOSITORY}"
    commit_data = json.loads(fetch_text(f"{api_root}/commits/{BRANCH}"))
    commit = commit_data.get("sha")
    if not commit:
        raise RuntimeError("GitHub did not return a source commit SHA.")

    raw_root = f"https://raw.githubusercontent.com/{REPOSITORY}/{commit}"
    metadata_value = json.loads(fetch_text(f"{raw_root}/revision/problem_metadata.json"))
    metadata_rows = metadata_value if isinstance(metadata_value, list) else list(metadata_value.values())
    metadata_by_slug = {item["slug"]: item for item in metadata_rows if item.get("slug")}
    dashboard = json.loads(fetch_text(f"{raw_root}/dashboard/problems.json"))
    if not isinstance(dashboard, list):
        raise RuntimeError("dashboard/problems.json must be an array.")

    rank = {"folder": 3, "loose_file": 2, "leetcode_api": 1}
    selected: dict[str, dict[str, Any]] = {}
    for row in dashboard:
        slug = row.get("leetcode_slug")
        code = row.get("leetcode_solution")
        if not slug or not code or row.get("solution_language") not in ("Python3", "Python"):
            continue
        existing = selected.get(slug)
        if existing is None or rank.get(row.get("source"), 0) > rank.get(existing.get("source"), 0):
            selected[slug] = row

    problems = []
    for slug, row in selected.items():
        code = str(row["leetcode_solution"])
        source_meta = metadata_by_slug.get(slug)
        class_name, method_name, can_invoke = first_method(code)
        tags = as_list(row.get("patterns"))
        topics = as_list(row.get("leetcode_tags"))
        leetcode_id = int(source_meta["leetcode_id"] if source_meta else row["number"])
        folder = str(source_meta.get("folder", "") if source_meta else row.get("folder", ""))
        title = str(source_meta.get("title") if source_meta else row.get("name") or slug)
        difficulty = str(source_meta.get("difficulty") if source_meta else row.get("difficulty") or "Unknown")
        if difficulty.lower() in ("easy", "medium", "hard"):
            difficulty = difficulty.title()
        else:
            difficulty = "Unknown"

        source_url = (
            f"https://github.com/{REPOSITORY}/blob/{commit}/{folder}/solution.py"
            if source_meta and folder
            else f"https://github.com/{REPOSITORY}/blob/{commit}/dashboard/problems.json"
        )
        strategy = str(row.get("strategy") or "")
        problems.append({
            "id": f"lc-{leetcode_id}",
            "leetcodeId": leetcode_id,
            "slug": str(slug),
            "folder": folder,
            "title": title,
            "difficulty": difficulty,
            "pattern": tags[0] if tags else "Unclassified",
            "variant": tags[1] if len(tags) > 1 else "",
            "secondaryPatterns": tags[1:],
            "topics": topics,
            "methodName": method_name,
            "className": class_name,
            "canInvoke": can_invoke,
            "input": "[]",
            "code": code,
            "sourceUrl": source_url,
            "explanation": strategy or "Step through the saved Python solution.",
            "recognition": "",
            "currentApproach": strategy,
        })

    problems.sort(key=lambda item: (item["leetcodeId"], item["slug"]))
    ids = [item["id"] for item in problems]
    if len(ids) != len(set(ids)):
        raise RuntimeError("Duplicate LeetCode IDs found; refusing to replace the catalogue.")
    if not problems:
        raise RuntimeError("No Python solution records were found; preserving the previous catalogue.")

    payload = {
        "schemaVersion": 1,
        "sourceCommit": commit,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "problems": problems,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=OUTPUT.parent, delete=False) as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
        temporary = Path(handle.name)
    temporary.replace(OUTPUT)
    print(f"Imported {len(problems)} unique Python solutions from {REPOSITORY}@{commit}")


if __name__ == "__main__":
    main()
