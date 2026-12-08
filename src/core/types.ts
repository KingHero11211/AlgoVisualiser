/**
 * The Step trace contract (M1).
 *
 * Every trace producer — a built-in algorithm engine today, the Python code
 * tracer in Phase 2 — emits the same `Step[]`, so the player and the
 * renderers never need to know where a trace came from.
 */

export const STEP_SCHEMA_VERSION = 1;

export type StepType =
  | 'compare'
  | 'swap'
  | 'set'
  | 'visit'
  | 'enqueue'
  | 'dequeue'
  | 'push'
  | 'pop'
  | 'call'
  | 'return'
  | 'done';

export type HighlightRole = 'active' | 'compare' | 'done' | 'pivot' | 'muted';

export interface Highlight {
  target: 'index' | 'node' | 'edge' | 'stack' | 'cell';
  id: number | string;
  role?: HighlightRole;
}

export interface ArraySnapshot {
  kind: 'array';
  values: number[];
}

export interface GraphNode {
  id: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  weight?: number;
}

/** A step's move from one node to another, drawn as a moving arrow. */
export interface Jump {
  from: string;
  to: string;
}

export interface GraphSnapshot {
  kind: 'graph';
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Where this step moves the algorithm's attention, drawn as a curved arrow. */
  jump?: Jump;
  /** Best known distance per node; null means "not reached yet". */
  distances?: Record<string, number | null>;
  visited?: string[];
  /** Queue or stack contents of the traversal, in order. */
  frontier?: string[];
}

export interface TreeEdge {
  id: string;
  from: string;
  to: string;
}

export interface TreeNode {
  id: string;
  /** Position supplied by the engine so the view only has to draw it. */
  x: number;
  y: number;
  value: number;
}

export interface TreeSnapshot {
  kind: 'tree';
  nodes: TreeNode[];
  edges: TreeEdge[];
  /** Where this step moves the algorithm's attention, drawn as a curved arrow. */
  jump?: Jump;
}

export interface CallFrame {
  name: string;
  args: { name: string; value: string }[];
}

export interface CallStackSnapshot {
  kind: 'callstack';
  frames: CallFrame[];
  result?: string;
}

export interface TableSnapshot {
  kind: 'table';
  /** Row labels, one per row of `cells`. */
  rows: string[];
  /** Column labels, one per column of every row. */
  columns: string[];
  /** A cell stays null until the algorithm writes it. */
  cells: (number | null)[][];
  caption?: string;
}

export interface ListNode {
  id: string;
  value: number;
  /** Position supplied by the engine so the view only has to draw it. */
  x: number;
  y: number;
}

export interface ListSnapshot {
  kind: 'list';
  nodes: ListNode[];
  /** `next` pointer of every node; null ends the chain. */
  next: Record<string, string | null>;
  /** The node the head pointer points at. */
  head: string | null;
  /** Where this step moves the algorithm's attention, drawn as a curved arrow. */
  jump?: Jump;
  caption?: string;
}

export interface SequenceItem {
  id: string;
  label: string;
}

export interface SequenceSnapshot {
  kind: 'sequence';
  /** A stack grows upwards, a queue runs left to right. */
  mode: 'stack' | 'queue';
  /** Bottom-to-top for a stack, front-to-back for a queue. */
  items: SequenceItem[];
  caption?: string;
}

/** Locals of the frame a traced Python program is currently executing. */
export interface VariablesSnapshot {
  kind: 'variables';
  rows: { name: string; value: string; changed?: boolean }[];
  caption?: string;
}

export type DataSnapshot =
  | ArraySnapshot
  | GraphSnapshot
  | TreeSnapshot
  | CallStackSnapshot
  | TableSnapshot
  | ListSnapshot
  | SequenceSnapshot
  | VariablesSnapshot;

export interface Counters {
  steps?: number;
  comparisons?: number;
  swaps?: number;
  writes?: number;
  visited?: number;
}

export interface Step {
  id: number;
  type: StepType;
  /** Index into the algorithm's pseudocode lines. */
  line: number;
  message: string;
  highlights?: Highlight[];
  state: DataSnapshot;
  counters?: Counters;
}

export type AlgorithmCategory =
  | 'Sorting'
  | 'Searching'
  | 'Graphs'
  | 'Trees'
  | 'Recursion'
  | 'Dynamic Programming'
  | 'Linked Lists'
  | 'Stacks & Queues';

export type InputKind = 'array' | 'arrayWithTarget' | 'graph' | 'number' | 'text';

export interface AlgorithmMeta {
  id: string;
  name: string;
  category: AlgorithmCategory;
  summary: string;
  time: string;
  space: string;
  inputKind: InputKind;
  pseudocode: string[];
}

export interface ArrayInput {
  kind: 'array';
  values: number[];
  target?: number;
}

export interface GraphInput {
  kind: 'graph';
  nodes: GraphNode[];
  edges: GraphEdge[];
  start: string;
}

export interface NumberInput {
  kind: 'number';
  n: number;
}

export interface TextInput {
  kind: 'text';
  text: string;
}

export type AlgorithmInput = ArrayInput | GraphInput | NumberInput | TextInput;

export interface AlgorithmEngine {
  meta: AlgorithmMeta;
  /** Returns a human-readable problem description, or null when valid. */
  validate(input: AlgorithmInput): string | null;
  run(input: AlgorithmInput): Step[];
}
