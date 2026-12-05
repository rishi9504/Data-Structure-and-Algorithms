type RunRequest = {
  type: "run";
  code: string;
  mode: "leetcode" | "script";
  inputJson: string;
  methodName: string;
  className: string;
};

const PYODIDE_VERSION = "314.0.8";
const PYODIDE_BASE = "https://cdn.jsdelivr.net/pyodide/v" + PYODIDE_VERSION + "/full/";
let pyodidePromise: Promise<any> | undefined;

async function getPyodide() {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      const pyodideModule = await import(PYODIDE_BASE + "pyodide.mjs");
      return pyodideModule.loadPyodide({ indexURL: PYODIDE_BASE });
    })();
  }
  return pyodidePromise;
}

const runner = "import contextlib\nimport io\nimport json\nimport sys\n\n__events = []\n__max_steps = 500\n__truncated = False\n__stdout = io.StringIO()\n__result = None\n__error = None\n\ndef __safe(value, depth=0):\n    if value is None or isinstance(value, (bool, int, float, str)):\n        return value\n    if depth >= 3:\n        return repr(value)[:120]\n    if isinstance(value, (list, tuple)):\n        return [__safe(item, depth + 1) for item in list(value)[:24]]\n    if isinstance(value, dict):\n        return {str(key): __safe(item, depth + 1) for key, item in list(value.items())[:24]}\n    return repr(value)[:120]\n\ndef __trace(frame, event, arg):\n    global __truncated\n    if frame.f_code.co_filename != \"<user_code>\":\n        return __trace\n    if event == \"line\":\n        if len(__events) >= __max_steps:\n            __truncated = True\n            return None\n        visible = {}\n        for key, value in frame.f_locals.items():\n            if key != \"self\" and not key.startswith(\"__\"):\n                try:\n                    visible[key] = __safe(value)\n                except Exception:\n                    visible[key] = \"<unavailable>\"\n        __events.append({\"event\": event, \"line\": frame.f_lineno, \"locals\": visible})\n    elif event in (\"call\", \"return\"):\n        if len(__events) < __max_steps:\n            __events.append({\"event\": event, \"line\": frame.f_lineno, \"locals\": {}})\n        else:\n            __truncated = True\n    return __trace\n\nimport typing\n__namespace = {\"__name__\": \"__main__\"}\n__namespace.update(vars(typing))\ntry:\n    __source = __code_text\n    with contextlib.redirect_stdout(__stdout):\n        sys.settrace(__trace)\n        exec(compile(__source, \"<user_code>\", \"exec\"), __namespace, __namespace)\n        if __run_mode == \"leetcode\":\n            __args = json.loads(__input_json)\n            if not isinstance(__args, list):\n                raise ValueError(\"LeetCode input must be a JSON array of method arguments.\")\n            __instance = __namespace[__class_name]()\n            __result = getattr(__instance, __method_name)(*__args)\n    sys.settrace(None)\nexcept Exception as exc:\n    sys.settrace(None)\n    __error = str(exc)\n\njson.dumps({\n    \"events\": __events,\n    \"result\": __safe(__result),\n    \"stdout\": __stdout.getvalue(),\n    \"error\": __error,\n    \"truncated\": __truncated\n})";

self.addEventListener("message", async (event: MessageEvent<RunRequest>) => {
  const request = event.data;
  if (request.type !== "run") return;
  try {
    const pyodide = await getPyodide();
    self.postMessage({ type: "started" });
    pyodide.globals.set("__code_text", request.code);
    pyodide.globals.set("__run_mode", request.mode);
    pyodide.globals.set("__input_json", request.inputJson);
    pyodide.globals.set("__method_name", request.methodName);
    pyodide.globals.set("__class_name", request.className);
    const payload = pyodide.runPython(runner) as string;
    self.postMessage({ type: "complete", payload: JSON.parse(payload) });
  } catch (error) {
    self.postMessage({
      type: "fatal",
      message: error instanceof Error ? error.message : String(error)
    });
  }
});

getPyodide()
  .then(() => self.postMessage({ type: "ready" }))
  .catch((error: unknown) =>
    self.postMessage({
      type: "fatal",
      message: error instanceof Error ? error.message : String(error)
    })
  );