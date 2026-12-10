/**
 * Integration check for tracer.py in Node, using the pyodide npm package.
 *
 * This loads a real Pyodide runtime, so it is slower than the pure unit tests.
 * It is intentionally kept: it proves sys.settrace, the JSON snapshot rules and
 * the event budget against a real interpreter instead of hand-written fixtures.
 */

import { beforeAll, describe, expect, it } from 'vitest';
import tracerSource from './tracer.py?raw';
import { normalizeTrace } from './normalize';
import type { RawTracePayload, TraceStep } from './types';

type LoadPyodide = (options?: { indexURL?: string }) => Promise<{
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: { get: (name: string) => unknown };
}>;

let traceProgram: ((source: string) => string) | null = null;

// Pyodide derives its own indexURL from a stack frame, which Vitest's transform
// breaks; point it at the npm package instead. A plain path works on Windows too.
const PYODIDE_DIR = decodeURIComponent(new URL('../../node_modules/pyodide/', import.meta.url).pathname).replace(
  /^\/([A-Za-z]:)/,
  '$1',
);

beforeAll(async () => {
  const module = (await import('pyodide')) as unknown as { loadPyodide: LoadPyodide };
  const pyodide = await module.loadPyodide({ indexURL: PYODIDE_DIR });
  await pyodide.runPythonAsync(tracerSource);
  traceProgram = pyodide.globals.get('trace_program') as (source: string) => string;
}, 180_000);

function run(code: string): { payload: RawTracePayload; steps: TraceStep[] } {
  if (!traceProgram) throw new Error('Pyodide did not load');
  const payload = JSON.parse(traceProgram(code)) as RawTracePayload;
  return { payload, steps: normalizeTrace(payload.events, code.split('\n')) };
}

describe('tracer.py in a real interpreter', () => {
  it('traces the loop program to total = 10', () => {
    const { payload, steps } = run('total = 0\nfor i in range(5):\n    total += i\n');

    expect(payload.error).toBeNull();
    expect(payload.limitReached).toBe(false);
    expect(steps.length).toBeGreaterThan(0);
    expect(steps[steps.length - 1].variables.total).toBe('10');
    expect(steps.some((step) => step.message === 'Line 3: total += i')).toBe(true);
  }, 60_000);

  it('reaches four nested factorial frames and returns 24', () => {
    const { payload, steps } = run(
      'def factorial(n):\n    return 1 if n <= 1 else n * factorial(n - 1)\n\nprint(factorial(4))\n',
    );

    expect(payload.error).toBeNull();
    const deepest = Math.max(
      ...steps.map((step) => step.callStack.filter((frame) => frame.name === 'factorial').length),
    );
    expect(deepest).toBe(4);
    expect(steps.some((step) => step.message === 'factorial returned 24')).toBe(true);
    expect(payload.output.trim()).toBe('24');
  }, 60_000);

  it('shows list mutation as [9, 1, 2, 5]', () => {
    const { payload, steps } = run('a = [3, 1, 2]\na.append(5)\na[0] = 9\n');

    expect(payload.error).toBeNull();
    expect(steps[steps.length - 1].variables.a).toBe('[9, 1, 2, 5]');
  }, 60_000);

  it('shows a tuple as (1, 2) and a list as [1, 2]', () => {
    const { payload, steps } = run('t = (1, 2)\nnums = [1, 2]\n');

    expect(payload.error).toBeNull();
    const last = steps[steps.length - 1].variables;
    expect(last.t).toBe('(1, 2)');
    expect(last.nums).toBe('[1, 2]');
  }, 60_000);

  it('shows a set as set({1}) and a frozenset as frozenset({3})', () => {
    const { payload, steps } = run('s = {1}\nf = frozenset([3])\n');

    expect(payload.error).toBeNull();
    const last = steps[steps.length - 1].variables;
    expect(last.s).toBe('set({1})');
    expect(last.f).toBe('frozenset({3})');
  }, 60_000);

  it('keeps the numbers of a list that holds a tuple', () => {
    const { payload, steps } = run('nums = [1, (2, 3), 5]\n');

    expect(payload.error).toBeNull();
    expect(steps[steps.length - 1].variables.nums).toBe('[1, (2, 3), 5]');
  }, 60_000);

  it('reports a runtime exception with type and line', () => {
    const { payload, steps } = run('x = 1 / 0\n');

    expect(payload.error).toMatchObject({ type: 'ZeroDivisionError', line: 1 });
    expect(payload.error?.message).toContain('division by zero');
    expect(steps.some((step) => step.type === 'exception')).toBe(true);
  }, 60_000);

  it('reports a friendly syntax error without crashing', () => {
    const { payload, steps } = run('def f(:\n');

    expect(payload.error?.type).toBe('SyntaxError');
    expect(payload.error?.line).toBe(1);
    expect(payload.error?.message).toContain('Syntax error on line 1');
    expect(steps).toEqual([]);
  }, 60_000);

  it('stops at the 5000-event budget and flags it', () => {
    const { payload } = run('i = 0\nwhile i < 100000:\n    i += 1\n');

    expect(payload.limitReached).toBe(true);
    expect(payload.events.length).toBe(5000);
  }, 60_000);
});
