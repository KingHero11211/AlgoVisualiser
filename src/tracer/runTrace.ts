/**
 * Main-thread API for the Python tracer spike.
 *
 * One warm worker is reused between runs. A run that outlives 5 seconds is
 * killed with terminate() and a replacement worker starts loading immediately,
 * so the page never freezes and the next Run is not a cold start.
 */

import type {
  RawTracePayload,
  TraceResult,
  WorkerInMessage,
  WorkerOutMessage,
  WorkerResultMessage,
} from './types';

const RUN_TIMEOUT_MS = 5000;

interface Session {
  worker: Worker;
  loadMs: number | null;
  ready: Promise<number>;
  fatal: string | null;
  onResult?: (message: WorkerResultMessage) => void;
}

let session: Session | null = null;

function createSession(): Session {
  const worker = new Worker(new URL('./pyodideWorker.ts', import.meta.url), { type: 'module' });
  let resolveReady: (loadMs: number) => void = () => {};
  let rejectReady: (message: string) => void = () => {};
  const ready = new Promise<number>((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  const current: Session = { worker, loadMs: null, ready, fatal: null };

  worker.addEventListener('message', (event: MessageEvent<WorkerOutMessage>) => {
    const message = event.data;
    if (message.type === 'ready') {
      current.loadMs = message.loadMs;
      resolveReady(message.loadMs);
      return;
    }
    if (message.type === 'fatal') {
      current.fatal = message.error;
      rejectReady(message.error);
      return;
    }
    current.onResult?.(message);
  });

  worker.addEventListener('error', (event) => {
    const text = `Tracer worker failed: ${event.message || 'unknown error'}`;
    current.fatal = text;
    rejectReady(text);
    current.onResult?.({
      type: 'result',
      events: [],
      output: '',
      error: { type: 'WorkerError', message: text, line: null },
      limitReached: false,
      runMs: 0,
    });
  });

  // Keep an eager prewarm from producing an unhandled rejection.
  void ready.catch(() => {});
  return current;
}

function getSession(): Session {
  if (!session) session = createSession();
  return session;
}

/** Loads Pyodide (if needed) and resolves with the cold-start time in ms. */
export async function prepareTrace(): Promise<number> {
  const current = getSession();
  if (current.loadMs !== null) return current.loadMs;
  return current.ready;
}

function failure(message: string, type: string, loadMs = 0, runMs = 0): TraceResult {
  return {
    events: [],
    output: '',
    limitReached: false,
    error: message,
    errorType: type,
    errorLine: null,
    timings: { loadMs, runMs },
  };
}

export async function runTrace(code: string): Promise<TraceResult> {
  const current = getSession();
  let loadMs: number;
  try {
    loadMs = await current.ready;
  } catch (error) {
    return failure(typeof error === 'string' ? error : 'Could not load Pyodide.', 'LoadError');
  }

  return new Promise<TraceResult>((resolve) => {
    let settled = false;

    const finish = (result: TraceResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      current.onResult = undefined;
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      current.onResult = undefined;
      current.worker.terminate();
      if (session === current) session = null;
      // Warm a fresh worker now so the next Run skips the cold start.
      getSession();
      resolve({
        events: [],
        output: '',
        limitReached: false,
        error: 'Execution timed out (5s). Check for an infinite loop.',
        errorType: 'Timeout',
        errorLine: null,
        timings: { loadMs, runMs: RUN_TIMEOUT_MS },
      });
    }, RUN_TIMEOUT_MS);

    current.onResult = (message) => {
      const payload = message as RawTracePayload & { runMs: number };
      const error = payload.error;
      let text: string | undefined;
      if (error) {
        text = error.type === 'SyntaxError' ? error.message : `${error.type}: ${error.message}`;
      }
      finish({
        events: payload.events,
        output: payload.output,
        limitReached: payload.limitReached,
        error: text,
        errorType: error?.type,
        errorLine: error?.line ?? null,
        timings: { loadMs, runMs: message.runMs },
      });
    };

    current.worker.postMessage({ type: 'run', code } satisfies WorkerInMessage);
  });
}
