# Repository discovery

Date: 2026-12-05

## App home and project state

- Host repository: https://github.com/rishi9504/Data-Structure-and-Algorithms
- Default branch: `main`; the recursive tree was complete and contained no `AGENTS.md`.
- App workspace `apps/dsa-knowledge-map/` does not exist yet.
- Existing build documentation lives under `codex/`; its plan sets the app home to `apps/dsa-knowledge-map/`, keeps the LeetCode repository read-only, and asks for bounded, reviewable phases.
- Representative learning content is organized under `Striver/BinaryTrees/` with `notes/`, `original-notes/`, `problems/`, and `tracker.md`. `LeetCodeFAANG/` contains notebooks. Do not alter these study files during app work.

## LeetCode source

- Dedicated source: https://github.com/rishi9504/Leetcode
- Default branch: `main`; public and readable.
- Current repository README describes 334 physical problem folders, plus 209 additional code records embedded in dashboard data. The dedicated repo has its own `revision/` layer, generated indexes, and sync-managed `README.md` / `solution.*` files.
- `revision/problem_metadata.json` currently contains 334 entries with `folder`, `sync_id`, `leetcode_id`, `slug`, `title`, and `difficulty`.
- A representative physical folder is `0001-two-sum/`, containing `solution.py`, generated `README.md`, and custom `REVISION.md`. Its front matter contains canonical ID/slug, topics, target pattern/variant, secondary patterns, confidence, and redo state.
- `revision/patterns/README.md` is a generated pattern index (for example Hashing, Two Pointers, Tree DFS / Recursion, Graph DFS / BFS, and Dynamic Programming). Topics and patterns are distinct fields.
- Join using verified `leetcode_id` and canonical `slug`; do not treat a numeric directory prefix as the public LeetCode ID. The repository audit records 125 folder-prefix mismatches.
- `dashboard/problems.json` has 652 rows, including duplicate/stale entries; 109 rows have neither a `leetcode_slug` nor solution code. Do not ingest it as a canonical catalogue without filtering and deduplication. The repo audit reports 543 unique problem slugs with code and identifies 209 API-only code records.
- Python is the initial execution language. The data also includes SQL and a small number of other languages; keep those visible as unsupported until a later runtime is added.
- Repository code is evidence of an available solution artifact, not reliable proof of a LeetCode accepted verdict. Keep acceptance unknown unless explicit trustworthy submission evidence is found.

## Visualization direction

- Preserve the existing knowledge-map goals and add a code-workbench view to each problem.
- Keep a generic execution trace (line, locals, call stack) independent from visual renderers selected by pattern/topic.
- First vertical slice: the actual Two Sum Python solution, a JSON input editor, real Python execution, step controls, and a visual array + hash-map state.
- Later renderers can specialize for pointers/windows, linked lists, trees, graphs, recursion, and DP without duplicating the question catalogue.
- Execute pasted/imported Python in a browser Web Worker; impose time and trace-step limits. Pyodide's official docs describe running Python in a module worker so long-running work does not block the UI: https://pyodide.org/en/stable/usage/webworker.html. Pin a stable runtime version during scaffold; do not use a development CDN URL.

## Unknowns

- Exact coverage of Python support needed for every LeetCode artifact is not established. Begin with conventional `class Solution` functions and basic JSON-compatible inputs; add common LeetCode structures and method-design harnesses only as a later, explicit capability.
- The initial snapshot is a read-only import. The app must not write back to the LeetCode repository.
