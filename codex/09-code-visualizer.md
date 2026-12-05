# Python code visualizer

This feature extends the DSA Knowledge Map. The app remains in the Data-Structure-and-Algorithms repository, and the dedicated LeetCode repository stays read-only.

## Implemented pilot

- A catalogue snapshot with 504 unique Python solution records, chosen by canonical slug and pinned to a LeetCode source commit.
- Pattern navigation and search over the imported catalogue; topics and difficulty appear on each problem.
- Two Sum as the first working example, with the saved source code and JSON method arguments.
- A Python script mode for complete snippets.
- A generic line trace with local variables, array and dictionary views, and return/output.
- Python runs in a module Web Worker through a pinned stable Pyodide runtime. Execution is capped by a timeout and a 500-event trace limit.
- Code edits are local to the browser.

## Next increments

1. Run and validate the catalogue refresh script; add import reports for unsupported-language, custom-harness, and unresolved records.
2. Improve filtering with difficulty and topic filters; add curated examples and test inputs.
3. Add purpose-built renderers for two pointers and sliding windows, linked lists, trees, graphs, recursion, and dynamic programming.
4. Add common ListNode and TreeNode input builders, then support design-problem operation streams.
5. Add local revision progress and export/import. Keep code availability separate from self-reported learning status.
6. Verify the production build and key interactions, then deploy only when explicitly requested.

A generic execution trace remains the fallback. Specialized views use explicit metadata or user choice; do not infer algorithm behavior from variable names alone.