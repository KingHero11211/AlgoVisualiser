/**
 * Module Web Worker for the Python tracer spike.
 *
 * Pyodide is loaded from the official jsDelivr CDN at an exact version, so the
 * 10 MB+ runtime is never bundled into the app (only this small worker chunk is).
 * The worker is created by runTrace.ts when the spike page opens.
 */

import tracerSource from './tracer.py?raw';
import type { WorkerInMessage, WorkerOutMessage, RawTracePayload } from './types';

const PYODIDE_VERSION = '0.29.5';
const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

interface PyodideGlobals {
  get(name: string): unknown;
}

interface PyodideInstance {
  runPythonAsync(code: string): Promise<unknown>;
  globals: PyodideGlobals;
}

type TraceProgram = ((source: string) => string) & { destroy?: () => void };

let loadPromise: Promise<{ pyodide: PyodideInstance; loadMs: number }> | null = null;

function send(message: WorkerOutMessage) {
  self.postMessage(message);
}

function loadPyodideRuntime(): Promise<{ pyodide: PyodideInstance; loadMs: number }> {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    const started = performance.now();
    // Keep the CDN import literal at runtime: Vite must not try to bundle it.
    const moduleUrl = `${PYODIDE_CDN}pyodide.mjs`;
    const module = (await import(/* @vite-ignore */ moduleUrl)) as {
      loadPyodide: (options: { indexURL: string }) => Promise<PyodideInstance>;
    };
    const pyodide = await module.loadPyodide({ indexURL: PYODIDE_CDN });
    await pyodide.runPythonAsync(tracerSource);
    return { pyodide, loadMs: performance.now() - started };
  })();
  return loadPromise;
}

// Start loading as soon as the page asks for the worker (spike page open only).
loadPyodideRuntime()
  .then(({ loadMs }) => send({ type: 'ready', loadMs }))
  .catch((error: unknown) => {
    loadPromise = null;
    send({ type: 'fatal', error: `Could not load Pyodide from the CDN: ${String(error)}` });
  });

self.addEventListener('message', async (event: MessageEvent<WorkerInMessage>) => {
  const message = event.data;
  if (!message || message.type !== 'run') return;

  try {
    const { pyodide } = await loadPyodideRuntime();
    const started = performance.now();
    const traceProgram = pyodide.globals.get('trace_program') as TraceProgram;
    let raw: string;
    try {
      raw = traceProgram(message.code);
    } finally {
      traceProgram.destroy?.();
    }
    const payload = JSON.parse(raw) as RawTracePayload;
    send({ type: 'result', ...payload, runMs: performance.now() - started });
  } catch (error) {
    send({
      type: 'result',
      events: [],
      output: '',
      error: { type: 'TracerError', message: `The tracer failed: ${String(error)}`, line: null },
      limitReached: false,
      runMs: 0,
    });
  }
});
