import { useEffect, useMemo, useRef, useState } from "react";
import { problems, type Problem } from "./data/problems";

type TraceEvent = {
  event: string;
  line: number;
  locals: Record<string, unknown>;
};

type RunPayload = {
  events: TraceEvent[];
  result: unknown;
  stdout: string;
  error: string | null;
  truncated: boolean;
};

type WorkerReply =
  | { type: "ready" }
  | { type: "started" }
  | { type: "complete"; payload: RunPayload }
  | { type: "fatal"; message: string };

function pretty(value: unknown) {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2) ?? String(value);
}

function collectionFrom(locals: Record<string, unknown>, kind: "array" | "map") {
  const preferred = kind === "array" ? ["nums", "arr", "values"] : ["lookup", "seen", "memo", "dp"];
  for (const name of preferred) {
    const value = locals[name];
    if (kind === "array" && Array.isArray(value)) return { name, value };
    if (kind === "map" && value && typeof value === "object" && !Array.isArray(value))
      return { name, value: value as Record<string, unknown> };
  }
  for (const [name, value] of Object.entries(locals)) {
    if (kind === "array" && Array.isArray(value)) return { name, value };
    if (kind === "map" && value && typeof value === "object" && !Array.isArray(value))
      return { name, value: value as Record<string, unknown> };
  }
  return { name: kind === "array" ? "array" : "map", value: kind === "array" ? [] : {} };
}

function App() {
  const [problem, setProblem] = useState(problems[0]);
  const [activePattern, setActivePattern] = useState("All");
  const [search, setSearch] = useState("");
  const [code, setCode] = useState(problem.code);
  const [input, setInput] = useState(problem.input);
  const [mode, setMode] = useState<"leetcode" | "script">("leetcode");
  const [editing, setEditing] = useState(false);
  const [trace, setTrace] = useState<TraceEvent[]>([]);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<RunPayload | null>(null);
  const [status, setStatus] = useState("Ready to run");
  const [playing, setPlaying] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const timeoutRef = useRef<number | undefined>(undefined);

  const patterns = useMemo(() => {
    const counts = new Map<string, number>();
    problems.forEach((item) => {
      new Set([item.pattern, ...item.secondaryPatterns]).forEach((label) => {
        counts.set(label, (counts.get(label) ?? 0) + 1);
      });
    });
    return Array.from(counts, ([label, count]) => ({ label, count, hint: "Problems using this pattern" }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, []);
  const visibleProblems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return problems.filter((item) => {
      const matchesPattern = activePattern === "All" || item.pattern === activePattern || item.secondaryPatterns.includes(activePattern);
      const matchesSearch = !query || [item.leetcodeId, item.title, item.slug].join(" ").toLowerCase().includes(query);
      return matchesPattern && matchesSearch;
    });
  }, [activePattern, search]);

  const activeEvent = trace[step];
  const locals = activeEvent?.locals ?? {};
  const { name: arrayName, value: arrayValue } = collectionFrom(locals, "array");
  const { name: mapName, value: mapValue } = collectionFrom(locals, "map");
  const array = arrayValue as unknown[];
  const map = mapValue as Record<string, unknown>;
  const entries = Object.entries(map);
  const currentIndex = typeof locals.i === "number" ? locals.i : -1;
  const target = typeof locals.target === "number" ? locals.target : undefined;
  const currentValue = locals.n;
  const complement =
    typeof target === "number" && typeof currentValue === "number"
      ? target - currentValue
      : undefined;
  const codeLines = useMemo(() => code.replace(/\n$/, "").split("\n"), [code]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setStep((current) => {
        if (current >= trace.length - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 700);
    return () => window.clearInterval(timer);
  }, [playing, trace.length]);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    },
    []
  );

  function stopWorker() {
    workerRef.current?.terminate();
    workerRef.current = null;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
  }

  function runCode() {
    stopWorker();
    setPlaying(false);
    setTrace([]);
    setStep(0);
    setResult(null);
    setStatus("Loading Python runtime…");
    const worker = new Worker(new URL("./visualizer.worker.ts", import.meta.url), {
      type: "module"
    });
    workerRef.current = worker;
    worker.onmessage = (message: MessageEvent<WorkerReply>) => {
      const reply = message.data;
      if (reply.type === "ready") {
        setStatus("Running code…");
        worker.postMessage({
          type: "run",
          code,
          mode,
          inputJson: input,
          methodName: problem.methodName,
          className: problem.className
        });
      } else if (reply.type === "started") {
        if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
        timeoutRef.current = window.setTimeout(() => {
          stopWorker();
          setStatus("Stopped: the code exceeded the 5 second limit.");
        }, 5000);
      } else if (reply.type === "complete") {
        if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
        const payload = reply.payload;
        setResult(payload);
        setTrace(payload.events);
        setStep(0);
        setStatus(payload.error ? "Run finished with an error" : "Run complete");
        worker.terminate();
        workerRef.current = null;
      } else {
        if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
        setStatus(reply.message);
        worker.terminate();
        workerRef.current = null;
      }
    };
    worker.onerror = () => {
      setStatus("The Python worker could not start. Check that the runtime CDN is reachable.");
      stopWorker();
    };
  }

  function chooseProblem(item: Problem) {
    setProblem(item);
    setActivePattern(item.pattern);
    setMode(item.canInvoke ? "leetcode" : "script");
    setCode(item.code);
    setInput(item.input);
    setResult(null);
    setTrace([]);
    setStep(0);
    setStatus("Ready to run");
  }

  const modified = code !== problem.code;
  const lineCount = codeLines.length;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">∷</div>
          <div>
            <strong>Code Walkthrough</strong>
            <span>DSA revision workspace</span>
          </div>
        </div>

        <div className="sidebar-section-label">LIBRARY</div>
        <button className="nav-link active">
          <span className="nav-icon">▦</span> Problem library
          <span className="nav-count">{problems.length}</span>
        </button>

        <div className="sidebar-section-label pattern-label">PATTERNS</div>
        <button className={activePattern === "All" ? "pattern-link active-pattern" : "pattern-link"} onClick={() => setActivePattern("All")}>
          <span className="pattern-dot" /><span>All patterns</span><span className="nav-count">{problems.length}</span>
        </button>
        {patterns.map((pattern) => (
          <button className={activePattern === pattern.label ? "pattern-link active-pattern" : "pattern-link"} key={pattern.label} title={pattern.hint} onClick={() => setActivePattern(pattern.label)}>
            <span className="pattern-dot" /><span>{pattern.label}</span><span className="nav-count">{pattern.count}</span>
          </button>
        ))}
        <div className="sidebar-section-label problem-list-label">PROBLEMS</div>
        <input className="problem-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search problems…" aria-label="Search problems" />
        <div className="problem-list">
          {visibleProblems.map((item) => (
            <button className={item.id === problem.id ? "problem-link selected-problem" : "problem-link"} key={item.id} onClick={() => chooseProblem(item)}>
              <span>{String(item.leetcodeId).padStart(4, "0")}</span>{item.title}
            </button>
          ))}
          {!visibleProblems.length && <div className="no-problems">No matching problems</div>}
        </div>

        <div className="sidebar-spacer" />
        <div className="repo-card">
          <span className="repo-status-dot" />
          <div>
            <strong>LeetCode source</strong>
            <span>Read-only · Python</span>
          </div>
        </div>
        <a className="sidebar-source" href="https://github.com/rishi9504/Leetcode" target="_blank" rel="noreferrer">
          Open source repository ↗
        </a>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Library</span><span className="crumb-separator">/</span>
            <span>{problem.pattern}</span><span className="crumb-separator">/</span>
            <strong>{problem.title}</strong>
          </div>
          <div className="topbar-right">
            <span className="saved-indicator"><i /> Local preview</span>
            <button className="avatar" aria-label="Profile">R</button>
          </div>
        </header>

        <div className="workspace">
          <section className="problem-column">
            <div className="problem-heading">
              <div className="eyebrow">LEETCODE {String(problem.leetcodeId).padStart(4, "0")}</div>
              <h1>{problem.title}</h1>
              <div className="problem-meta">
                <span className="difficulty">{problem.difficulty}</span>
                <span className="tag">{problem.pattern}</span>
                <span className="tag muted-tag">{problem.variant}</span>
                {problem.topics.slice(0, 3).map((topic) => <span className="tag topic-tag" key={topic}>{topic}</span>)}
              </div>
              <p>{problem.explanation}</p>
            </div>

            <div className="input-card">
              <div className="section-heading">
                <div><span className="section-kicker">EXECUTION SETUP</span><h2>Choose how to run</h2></div>
                <span className="runtime-pill"><i /> Python in browser</span>
              </div>
              <div className="mode-switch" role="tablist" aria-label="Execution mode">
                <button className={mode === "leetcode" ? "selected" : ""} onClick={() => setMode("leetcode")} disabled={!problem.canInvoke} title={problem.canInvoke ? "Call the saved Solution method" : "This artifact does not match the standard Solution method harness"}>
                  LeetCode method
                </button>
                <button className={mode === "script" ? "selected" : ""} onClick={() => setMode("script")}>
                  Python script
                </button>
              </div>
              {mode === "leetcode" ? (
                <label className="input-label">
                  Method arguments <span>JSON array</span>
                  <textarea value={input} onChange={(event) => setInput(event.target.value)} rows={2} spellCheck={false} />
                </label>
              ) : (
                <div className="script-hint">The script runs from top to bottom. Use print() to see output.</div>
              )}
              <div className="run-row">
                <button className="run-button" onClick={runCode}><span>▶</span> Run and trace</button>
                <span className="run-status">{status}</span>
              </div>
            </div>

            <div className="code-card">
              <div className="code-toolbar">
                <div className="code-title"><span className="python-badge">Py</span><strong>solution.py</strong>
                  <span className={modified ? "edited-label" : "source-label"}>{modified ? "local edits" : "from repo"}</span>
                </div>
                <div className="code-actions">
                  <a href={problem.sourceUrl} target="_blank" rel="noreferrer">Source ↗</a>
                  <button onClick={() => setEditing((value) => !value)}>{editing ? "Show trace view" : "Edit code"}</button>
                </div>
              </div>
              {editing ? (
                <textarea className="code-editor" value={code} onChange={(event) => setCode(event.target.value)} spellCheck={false} />
              ) : (
                <div className="code-view" aria-label="Python source code">
                  {codeLines.map((line, index) => {
                    const lineNumber = index + 1;
                    const isActive = activeEvent?.line === lineNumber;
                    return (
                      <div className={isActive ? "code-line active-line" : "code-line"} key={lineNumber}>
                        <span className="line-number">{lineNumber}</span><code>{line || " "}</code>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="code-footer">
                <span>{lineCount} lines</span>
                <span>Execution stays in this browser tab</span>
              </div>
            </div>
          </section>

          <section className="visual-column">
            <div className="visual-header">
              <div><span className="section-kicker">LIVE STATE</span><h2>Execution trace</h2></div>
              <span className={result?.error ? "state-badge error-state" : "state-badge"}>
                <i /> {result?.error ? "Error" : result ? "Complete" : "Waiting"}
              </span>
            </div>

            <div className="step-card">
              <div className="step-topline">
                <span>STEP <strong>{trace.length ? step + 1 : 0}</strong><span className="step-total"> / {trace.length}</span></span>
                <span>{activeEvent ? "Line " + activeEvent.line : "Run the code to begin"}</span>
              </div>
              <div className="step-controls">
                <button aria-label="Previous step" onClick={() => { setPlaying(false); setStep((value) => Math.max(0, value - 1)); }} disabled={!trace.length || step === 0}>‹</button>
                <button className="play-button" aria-label={playing ? "Pause trace" : "Play trace"} onClick={() => setPlaying((value) => !value)} disabled={!trace.length}>{playing ? "Ⅱ" : "▶"}</button>
                <button aria-label="Next step" onClick={() => { setPlaying(false); setStep((value) => Math.min(trace.length - 1, value + 1)); }} disabled={!trace.length || step >= trace.length - 1}>›</button>
                <input aria-label="Trace position" type="range" min="0" max={Math.max(0, trace.length - 1)} value={Math.min(step, Math.max(0, trace.length - 1))} onChange={(event) => { setPlaying(false); setStep(Number(event.target.value)); }} disabled={!trace.length} />
              </div>
            </div>

            <div className="visual-card">
              <div className="visual-card-title"><div><span className="visual-icon array-icon">[ ]</span><strong>{arrayName}</strong></div><span className="value-count">{array.length} values</span></div>
              <div className="array-track">
                {array.length ? array.map((value, index) => (
                  <div className={index === currentIndex ? "array-cell current-cell" : "array-cell"} key={index}>
                    <span className="array-index">{index}</span><strong>{String(value)}</strong>
                    {index === currentIndex && <span className="pointer-label">i</span>}
                  </div>
                )) : <div className="empty-state">Array appears when execution reaches the method.</div>}
              </div>
              <div className="current-readout">
                <span>i <b>{typeof locals.i === "number" ? String(locals.i) : "—"}</b></span>
                <span>n <b>{locals.n === undefined ? "—" : String(locals.n)}</b></span>
                <span>target <b>{target === undefined ? "—" : String(target)}</b></span>
                <span>need <b>{complement === undefined ? "—" : String(complement)}</b></span>
              </div>
            </div>

            <div className="visual-card map-card">
              <div className="visual-card-title"><div><span className="visual-icon map-icon">↔</span><strong>{mapName}</strong></div><span className="value-count">{entries.length} entries</span></div>
              {entries.length ? (
                <div className="map-list">
                  {entries.map(([key, value]) => (
                    <div className={Number(key) === complement ? "map-row match-row" : "map-row"} key={key}>
                      <span className="map-key">{key}</span><span className="map-arrow">→</span><strong>{String(value)}</strong>
                      {Number(key) === complement && <span className="match-label">complement</span>}
                    </div>
                  ))}
                </div>
              ) : <div className="empty-state map-empty">The lookup starts empty. Each visited number is added with its index.</div>}
              <div className="map-caption">Key: number seen <span>·</span> Value: its index</div>
            </div>

            <div className="bottom-grid">
              <div className="mini-card">
                <span className="section-kicker">RETURN VALUE</span>
                <strong className="result-value">{result?.error ? "—" : result ? pretty(result.result) : "—"}</strong>
                {result?.error && <span className="error-copy">{result.error}</span>}
                {result?.truncated && <span className="warning-copy">Trace capped at 500 steps.</span>}
              </div>
              <div className="mini-card">
                <span className="section-kicker">VARIABLES NOW</span>
                <div className="variable-list">
                  {Object.entries(locals).filter(([key]) => key !== "self").slice(0, 5).map(([key, value]) => (
                    <div key={key}><span>{key}</span><code>{pretty(value)}</code></div>
                  ))}
                  {!Object.keys(locals).length && <span className="muted-copy">No variables yet</span>}
                </div>
              </div>
            </div>

            {result?.stdout && <div className="output-card"><span className="section-kicker">OUTPUT</span><pre>{result.stdout}</pre></div>}
            {result?.truncated && <p className="trace-note">The trace reached its 500-step limit. The program finished, but later state changes were omitted.</p>}
          </section>
        </div>
      </main>
    </div>
  );
}

export default App;