/**
 * Types for the Python tracer (worker <-> page protocol and trace steps).
 *
 * The replayable shapes stay separate from `Step` because they add a call stack,
 * per-step variables and captured stdout; `VariablesSnapshot` lives in the
 * shared contract so the variables view is a first-class snapshot kind.
 */

import type { VariablesSnapshot } from '../core/types';

export type { VariablesSnapshot };

export type TraceEventType = 'line' | 'call' | 'return' | 'exception';

/** One traced frame with the arguments bound at the time of the event. */
export interface RawFrame {
  name: string;
  args: [name: string, value: RawValue][];
}

/**
 * A JSON-safe snapshot of one local variable's value, produced by tracer.py.
 * `__repr__` marks Python repr text for values with no JSON equivalent, so the
 * page can show `Point(3, 4)` unquoted.
 */
export type RawValue =
  | null
  | boolean
  | number
  | string
  | RawValue[]
  | { [key: string]: RawValue }
  | { __repr__: string };

export interface RawException {
  type: string;
  message: string;
}

/** One event emitted by `sys.settrace` for a `<user>` frame. */
export interface RawEvent {
  event: TraceEventType;
  /** 1-based line in the pasted source. */
  line: number;
  func: string;
  depth: number;
  frames: RawFrame[];
  /** The current frame's locals (module globals for the top frame), already filtered. */
  variables: Record<string, RawValue>;
  returnValue?: RawValue;
  exception?: RawException;
  /** stdout captured since the previous event, attached to the step that follows it. */
  output?: string;
}

export interface RawTraceError {
  type: string;
  message: string;
  line: number | null;
}

export interface RawTracePayload {
  events: RawEvent[];
  output: string;
  error: RawTraceError | null;
  limitReached: boolean;
}

export type WorkerInMessage = { type: 'run'; code: string };

export interface WorkerReadyMessage {
  type: 'ready';
  loadMs: number;
}

export interface WorkerResultMessage extends RawTracePayload {
  type: 'result';
  runMs: number;
}

export interface WorkerFatalMessage {
  type: 'fatal';
  error: string;
}

export type WorkerOutMessage = WorkerReadyMessage | WorkerResultMessage | WorkerFatalMessage;

export interface TraceResult {
  events: RawEvent[];
  output: string;
  limitReached: boolean;
  /** Plain-English failure text for the page; absent when the run completed. */
  error?: string;
  errorType?: string;
  errorLine?: number | null;
  timings: { loadMs: number; runMs: number };
}

/** Shared `CallFrame` shape, reused so a later sprint can lift this into core types. */
export interface TraceFrame {
  name: string;
  args: { name: string; value: string }[];
}

export interface TraceStep {
  id: number;
  type: TraceEventType;
  /** 1-based source line, like `Step.line` indexes pseudocode lines today. */
  line: number;
  message: string;
  depth: number;
  callStack: TraceFrame[];
  /** name -> display value, ready for a variables table. */
  variables: Record<string, string>;
  changedVariables: string[];
  output?: string;
  state: VariablesSnapshot;
}
