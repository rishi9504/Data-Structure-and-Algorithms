# DSA Code Walkthrough

A categorized Python code visualizer inside the DSA Knowledge Map. The checked-in catalogue has 504 unique Python solution records from a pinned snapshot of the dedicated LeetCode repository.

## Run locally

From this directory, install dependencies and start Vite:

    npm install
    npm run dev

To refresh the read-only LeetCode snapshot, run:

    python scripts/sync_leetcode_catalog.py

The importer uses canonical slugs, keeps one record per problem, filters to Python code, and writes the new catalogue atomically. It does not change the LeetCode repository.

The Python runtime loads from a pinned stable Pyodide CDN release in a module Web Worker. The first run needs an internet connection. User code runs in the browser worker and is not sent to an app server.

## Current capabilities

- Browse and search the imported Python solutions by pattern, title, slug, or LeetCode ID.
- Filter by primary and secondary pattern labels, with topic and difficulty shown on each problem.
- Run a conventional Solution class method with JSON arguments, or run a complete Python script.
- Step through Python line events and inspect locals, arrays, dictionaries, and return/output.
- Edit the displayed code locally in the browser. Changes are not written to either source repository.

This is an early visualizer: specialized tree, graph, linked-list, and dynamic-programming views; LeetCode input builders; durable progress; and deployment remain future work. Some imported solutions use unsupported packages or custom design-class harnesses and may not run in LeetCode method mode.