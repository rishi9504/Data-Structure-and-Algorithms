# DSA Code Walkthrough

A first code-visualization slice inside the DSA Knowledge Map app. It loads the Two Sum Python solution and lets you run it with a JSON argument list, step through Python line events, and inspect the array, hash map, variables, and return value.

## Run locally

\`\`\`bash
npm install
npm run dev
\`\`\`

The Python runtime is loaded from the pinned Pyodide stable CDN release in a module Web Worker. The first run needs an internet connection. User code runs in the browser worker; it is not sent to an app server.

## Current scope

- One imported LeetCode problem: Two Sum.
- LeetCode method mode calls \`Solution().twoSum(*arguments)\`; enter arguments as a JSON array, for example \`[[2, 7, 11, 15], 9]\`.
- Python script mode runs a complete top-level script and captures standard output.
- Trace captures line events and a capped snapshot of common Python values.
- This is a visualization pilot, not a complete Python debugger. It does not yet support all LeetCode harness types, imports, or design-problem classes.
- Repo import, category expansion, tree/graph/DP visual renderers, persistence, and deployment remain later phases.

Saved LeetCode code is linked to its source and is never written back by this app.