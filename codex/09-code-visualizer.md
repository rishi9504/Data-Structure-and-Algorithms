# Python code-visualizer pilot

This is a focused addition to the DSA Knowledge Map plan. It does not replace the knowledge map or the two-repository ingestion policy.

## First vertical slice

- App location remains \`apps/dsa-knowledge-map/\`.
- Seed the pilot with the real Two Sum artifact and its existing revision metadata.
- Show a pattern group and the problem's difficulty, topic, target pattern, and source link.
- Support LeetCode-method mode with JSON arguments and generic script mode with standard output.
- Run Python in a module Web Worker using a pinned stable Pyodide runtime; cap execution time and trace events.
- Display code-line stepping, locals, an array view, a dictionary view, and the return/output.
- Keep the source LeetCode repository read-only. Any code edits remain browser-local.
- Keep the UI responsive on tablet and phone.

## Next increments

1. Ingestion: generate a validated catalogue from canonical metadata plus \`REVISION.md\` and \`solution.py\`; key by verified LeetCode ID and slug.
2. Pattern navigation: load all verified Python solutions and expose existing pattern/topic filters; preserve multiple patterns without duplicate problem counts.
3. Visual renderers: add sliding-window/two-pointer overlays, linked-list node pointers, tree and graph traversal state, and DP table/memo views.
4. Harnesses: add common \`ListNode\` and \`TreeNode\` builders, then support design-problem operation streams.
5. Progress and release: keep learning status independent from code availability; add local progress export/import, then deploy only when explicitly requested.

A generic trace remains available for every supported Python snippet. A specialized renderer is selected by explicit problem metadata or user choice; do not infer algorithm semantics from variable names alone.