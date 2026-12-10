/**
 * Pure conversion from raw tracer events to replayable steps.
 *
 * No Pyodide and no DOM: hand-written fixtures can exercise it in tests, and
 * the code lab feeds the result straight into `usePlayer`.
 */

import type { RawEvent, RawFrame, RawValue, TraceFrame, TraceStep, VariablesSnapshot } from './types';

const MAX_DISPLAY = 200;

function clip(text: string): string {
  return text.length > MAX_DISPLAY ? `${text.slice(0, MAX_DISPLAY)}...` : text;
}

/** Python-flavoured display text for the JSON-safe value produced by tracer.py. */
export function displayValue(value: RawValue | undefined): string {
  if (value === undefined || value === null) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : String(value);
  if (typeof value === 'string') return clip(JSON.stringify(value));
  if (Array.isArray(value)) return clip(`[${value.map((item) => displayValue(item)).join(', ')}]`);
  if (isRepr(value)) return clip(value.__repr__);
  return clip(
    `{${Object.entries(value)
      .map(([key, item]) => `${key}: ${displayValue(item)}`)
      .join(', ')}}`,
  );
}

/** tracer.py tags values it can only describe with `repr()` (objects, tuples, sets, bytes, ...). */
function isRepr(value: object): value is { __repr__: string } {
  const keys = Object.keys(value);
  return keys.length === 1 && keys[0] === '__repr__' && typeof (value as { __repr__?: unknown }).__repr__ === 'string';
}

function frameName(frame: RawFrame): string {
  return frame.name === '<module>' ? '(module)' : frame.name;
}

function toCallFrame(frame: RawFrame): TraceFrame {
  return {
    name: frameName(frame),
    args: frame.args.map(([name, value]) => ({ name, value: displayValue(value) })),
  };
}

function sourceLine(source: string[], line: number): string {
  const text = source[line - 1] ?? '';
  return text.trim();
}

/** A compiled module with no statements reports line 0; the UI expects 1-based lines. */
function lineOf(event: RawEvent): number {
  return event.line > 0 ? event.line : 1;
}

function messageFor(event: RawEvent, source: string[]): string {
  if (event.event === 'call') {
    if (event.func === '<module>') return 'Start of program';
    const frame = event.frames[event.frames.length - 1];
    const args = (frame?.args ?? []).map(([name, value]) => `${name}=${displayValue(value)}`).join(', ');
    return `Calling ${event.func}(${args})`;
  }
  if (event.event === 'return') {
    if (event.func === '<module>') return 'Program finished';
    return `${event.func} returned ${displayValue(event.returnValue)}`;
  }
  if (event.event === 'exception') {
    const type = event.exception?.type ?? 'Exception';
    const text = event.exception?.message ?? 'unknown error';
    return `${type}: ${text} (line ${event.line})`;
  }
  const text = sourceLine(source, event.line);
  return text ? `Line ${event.line}: ${text}` : `Line ${event.line}`;
}

function changedNames(previous: Record<string, string> | null, current: Record<string, string>): string[] {
  return Object.keys(current).filter((name) => previous === null || previous[name] !== current[name]);
}

export function normalizeTrace(events: RawEvent[], source: string[]): TraceStep[] {
  let previousVariables: Record<string, string> | null = null;

  return events.map((event, index) => {
    const variables: Record<string, string> = {};
    for (const [name, value] of Object.entries(event.variables)) {
      variables[name] = displayValue(value);
    }
    const changedVariables = changedNames(previousVariables, variables);
    previousVariables = variables;

    const callStack = event.frames.map(toCallFrame);
    const changed = new Set(changedVariables);
    const state: VariablesSnapshot = {
      kind: 'variables',
      rows: Object.entries(variables).map(([name, value]) => ({ name, value, changed: changed.has(name) })),
    };

    return {
      id: index,
      type: event.event,
      line: lineOf(event),
      message: messageFor(event, source),
      depth: event.depth,
      callStack,
      variables,
      changedVariables,
      output: event.output,
      state,
    };
  });
}
