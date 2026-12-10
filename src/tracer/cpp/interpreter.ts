/**
 * Tree-walking interpreter for the C++ subset, with tracing.
 *
 * It emits the same `TraceStep` shape the Python tracer produces, so the code
 * lab's player, variables table and call stack need no special cases. Steps are
 * one per executed statement, plus call/return events and a final exception
 * event, and everything runs on the page (no compiler download).
 */

import type { VariablesSnapshot } from '../../core/types';
import type { TraceEventType, TraceFrame, TraceStep } from '../types';
import type { DeclItem, Expr, FuncDef, Program, Stmt, TypeRef } from './ast';
import { CppRuntimeError, CppSyntaxError } from './errors';
import { Parser } from './parse';

const MAX_EVENTS = 5000;
const MAX_OPS = 1_000_000;
const MAX_OUTPUT = 20000;
const MAX_DEPTH = 120;
const MAX_ITEMS = 50;

// ---------------------------------------------------------------- values

export type Val =
  | { t: 'int'; v: number }
  | { t: 'double'; v: number }
  | { t: 'bool'; v: boolean }
  | { t: 'char'; v: string }
  | { t: 'string'; v: string }
  | { t: 'seq'; items: Val[]; vector: boolean }
  /** `v.begin()` / `v.end()` of a vector, enough for sort and reverse. */
  | { t: 'iter'; seq: Val & { t: 'seq' }; atEnd: boolean; label: string }
  | { t: 'void' }
  | { t: 'null' }
  | { t: 'cout' }
  | { t: 'cin' }
  | { t: 'endl' };

const COUT: Val = { t: 'cout' };
const CIN: Val = { t: 'cin' };
const ENDL: Val = { t: 'endl' };
const VOID: Val = { t: 'void' };

function copyVal(value: Val): Val {
  if (value.t === 'seq') return { t: 'seq', items: value.items.map(copyVal), vector: value.vector };
  if (value.t === 'string') return { t: 'string', v: value.v };
  return value;
}

function formatDouble(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (!Number.isFinite(value)) return value > 0 ? 'inf' : '-inf';
  if (Number.isInteger(value) && Math.abs(value) < 1e15) return String(value);
  return String(Number(value.toPrecision(6)));
}

function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
    .replace(/\r/g, '\\r');
}

function escapeChar(text: string): string {
  if (text === '\n') return '\\n';
  if (text === '\t') return '\\t';
  if (text === '\r') return '\\r';
  if (text === '\0') return '\\0';
  if (text === "'") return "\\'";
  if (text === '\\') return '\\\\';
  return text;
}

/** How a value reads in the variables table and call stack. */
export function formatValue(value: Val): string {
  switch (value.t) {
    case 'int':
      return String(value.v);
    case 'double':
      return formatDouble(value.v);
    case 'bool':
      return value.v ? 'true' : 'false';
    case 'char':
      return `'${escapeChar(value.v)}'`;
    case 'string':
      return `"${escapeText(value.v.length > 200 ? `${value.v.slice(0, 200)}...` : value.v)}"`;
    case 'seq': {
      const shown = value.items.slice(0, MAX_ITEMS).map(formatValue);
      if (value.items.length > MAX_ITEMS) shown.push('...');
      return `{${shown.join(', ')}}`;
    }
    case 'iter':
      return `${value.label}.${value.atEnd ? 'end' : 'begin'}()`;
    case 'null':
      return 'nullptr';
    case 'void':
      return 'void';
    case 'cout':
      return 'cout';
    case 'cin':
      return 'cin';
    case 'endl':
      return 'endl';
  }
}

/** How `cout << value` prints it (C++ prints bools as 1/0 by default). */
function coutText(value: Val): string {
  switch (value.t) {
    case 'bool':
      return value.v ? '1' : '0';
    case 'char':
      return value.v;
    case 'string':
      return value.v;
    case 'int':
      return String(value.v);
    case 'double':
      return formatDouble(value.v);
    default:
      return formatValue(value);
  }
}

// ---------------------------------------------------------------- runtime

interface Cell {
  val: Val;
}

interface Frame {
  name: string;
  args: { name: string; val: Val }[];
  /** Innermost scope last; a function's first scope holds its parameters. */
  scopes: Map<string, Cell>[];
}

type LValue =
  | { kind: 'cell'; cell: Cell }
  | { kind: 'item'; seq: Val & { t: 'seq' }; index: number }
  /** One character of a string variable: `s[i] = 'c'`. */
  | { kind: 'char'; cell: Cell; index: number; line: number };

class ReturnSignal {
  constructor(
    readonly value: Val,
    readonly line: number,
  ) {}
}

class BreakSignal {}
class ContinueSignal {}

/** Builtins with a fixed signature; swap, printf and puts bind their arguments themselves. */
const BUILTIN_FUNCTIONS = new Set(['abs', 'min', 'max', 'sqrt', 'pow', 'to_string', 'stoi']);

export interface CppTraceResult {
  steps: TraceStep[];
  error?: string;
  errorLine: number | null;
  limitReached: boolean;
  runMs: number;
}

export function runCppTrace(code: string, input = ''): CppTraceResult {
  const started = performance.now();
  const source = code.split('\n');
  let program: Program;
  try {
    program = new Parser(code).parseProgram();
  } catch (error) {
    if (error instanceof CppSyntaxError) {
      return {
        steps: [],
        error: `Syntax error: ${error.message}`,
        errorLine: error.line,
        limitReached: false,
        runMs: performance.now() - started,
      };
    }
    throw error;
  }

  const outcome = new Interpreter(program, source, input).run();
  return { ...outcome, runMs: performance.now() - started };
}

class Interpreter {
  private readonly steps: TraceStep[] = [];
  private readonly frames: Frame[] = [];
  private readonly globals = new Map<string, Cell>();
  private output = '';
  private ops = 0;
  private limitReached = false;
  private mutations = 0;
  private previous: Record<string, string> | null = null;

  /** Values for `cin >>`, one whitespace-separated token per read. */
  private readonly inputTokens: string[];
  private inputIndex = 0;

  constructor(
    private readonly program: Program,
    private readonly source: string[],
    input: string,
  ) {
    this.inputTokens = input.split(/\s+/).filter((token) => token !== '');
  }

  run(): { steps: TraceStep[]; error?: string; errorLine: number | null; limitReached: boolean } {
    let error: string | undefined;
    let errorLine: number | null = null;

    try {
      this.initGlobals();
      const main = this.program.functions.get('main');
      if (!main) throw new CppRuntimeError("no 'int main()' function was found", 1);

      const frame: Frame = { name: 'main', args: [], scopes: [new Map()] };
      this.frames.push(frame);
      try {
        this.emit('call', main.line, 'Start of program');
        this.executeBody(main, frame);
        this.emit('return', main.line, 'Program finished');
      } finally {
        this.frames.pop();
      }
    } catch (thrown) {
      const described = describeError(thrown);
      if (!described) throw thrown;
      error = described.message;
      errorLine = described.line;
      this.emit('exception', described.line, described.message);
    }

    return { steps: this.steps, error, errorLine, limitReached: this.limitReached };
  }

  // ------------------------------------------------------------- tracing

  private emit(type: TraceEventType, line: number, message: string): void {
    if (this.steps.length >= MAX_EVENTS) {
      this.limitReached = true;
      return;
    }

    const variables: Record<string, string> = {};
    for (const [name, cell] of this.globals) variables[name] = formatValue(cell.val);
    const frame = this.frames[this.frames.length - 1];
    if (frame) {
      for (const scope of frame.scopes) {
        for (const [name, cell] of scope) variables[name] = formatValue(cell.val);
      }
    }

    const changed = new Set(
      Object.entries(variables)
        .filter(([name, value]) => this.previous === null || this.previous[name] !== value)
        .map(([name]) => name),
    );
    const changedVariables = [...changed];
    this.previous = variables;

    const callStack: TraceFrame[] = this.frames.map((item) => ({
      name: item.name,
      args: item.args.map((arg) => ({ name: arg.name, value: formatValue(arg.val) })),
    }));

    const state: VariablesSnapshot = {
      kind: 'variables',
      rows: Object.entries(variables).map(([name, value]) => ({
        name,
        value,
        changed: changed.has(name),
      })),
    };

    this.steps.push({
      id: this.steps.length,
      type,
      line: line > 0 ? line : 1,
      message,
      depth: Math.max(0, this.frames.length - 1),
      callStack,
      variables,
      changedVariables,
      output: this.output ? this.output : undefined,
      state,
    });
  }

  private sourceText(line: number): string {
    return (this.source[line - 1] ?? '').trim();
  }

  private lineMessage(line: number): string {
    const text = this.sourceText(line);
    return text ? `Line ${line}: ${text}` : `Line ${line}`;
  }

  /** A second step after an in-place call, so the result shows on the same line. */
  private emitResult(line: number): void {
    const text = this.sourceText(line);
    this.emit('line', line, text ? `Line ${line} done: ${text}` : `Line ${line} done`);
  }

  private tick(line: number): void {
    this.ops += 1;
    if (this.ops > MAX_OPS) {
      throw new CppRuntimeError(
        'Execution stopped after 1,000,000 statements. Check for an infinite loop.',
        line,
        'timeout',
      );
    }
  }

  private write(text: string): void {
    if (this.output.length >= MAX_OUTPUT) return;
    this.output += text;
    if (this.output.length > MAX_OUTPUT) {
      this.output = `${this.output.slice(0, MAX_OUTPUT)}\n[output truncated]`;
    }
  }

  // ---------------------------------------------------------- statements

  private execStmt(stmt: Stmt, frame: Frame): void {
    this.tick(stmt.line);

    if (stmt.k === 'block') {
      frame.scopes.push(new Map());
      try {
        for (const child of stmt.body) this.execStmt(child, frame);
      } finally {
        frame.scopes.pop();
      }
      return;
    }
    if (stmt.k === 'noop') return;
    if (stmt.k === 'for' || stmt.k === 'forRange' || stmt.k === 'while' || stmt.k === 'doWhile') {
      this.execLoop(stmt, frame);
      return;
    }

    this.emit('line', stmt.line, this.lineMessage(stmt.line));

    switch (stmt.k) {
      case 'expr': {
        const before = this.mutations;
        this.evalExpr(stmt.expr, frame);
        if (this.mutations !== before) this.emitResult(stmt.line);
        return;
      }
      case 'decl':
        this.execDecl(stmt.type, stmt.items, frame);
        return;
      case 'if':
        if (this.truthy(this.evalExpr(stmt.test, frame), stmt.line)) this.execStmt(stmt.then, frame);
        else if (stmt.otherwise) this.execStmt(stmt.otherwise, frame);
        return;
      case 'return': {
        const value = stmt.value ? this.evalExpr(stmt.value, frame) : VOID;
        throw new ReturnSignal(value, stmt.line);
      }
      case 'break':
        throw new BreakSignal();
      case 'continue':
        throw new ContinueSignal();
    }
  }

  private execLoop(
    stmt: Extract<Stmt, { k: 'for' | 'forRange' | 'while' | 'doWhile' }>,
    frame: Frame,
  ): void {
    const line = stmt.line;

    if (stmt.k === 'for') {
      frame.scopes.push(new Map());
      try {
        if (stmt.init) this.execStmt(stmt.init, frame);
        for (;;) {
          this.emitLoopLine(line);
          if (stmt.test && !this.truthy(this.evalExpr(stmt.test, frame), line)) break;
          if (this.execLoopBody(stmt.body, frame)) break;
          if (stmt.update) this.evalExpr(stmt.update, frame);
        }
      } finally {
        frame.scopes.pop();
      }
      return;
    }

    if (stmt.k === 'forRange') {
      if (stmt.item.byRef) {
        throw new CppRuntimeError('for (int &x : ...) is not supported: the loop variable is a copy', line);
      }
      const iterable =
        stmt.iterable.k === 'initList'
          ? ({ t: 'seq', items: stmt.iterable.items.map((entry) => this.evalExpr(entry, frame)), vector: false } as Val)
          : this.evalExpr(stmt.iterable, frame);
      const values = this.sequenceItems(iterable, line).map(copyVal);
      frame.scopes.push(new Map());
      try {
        const scope = frame.scopes[frame.scopes.length - 1];
        for (const value of values) {
          this.tick(line);
          scope.set(stmt.item.name, { val: this.coerce(copyVal(value), stmt.type, line) });
          this.emit('line', line, this.lineMessage(line));
          if (this.execLoopBody(stmt.body, frame)) break;
        }
      } finally {
        frame.scopes.pop();
      }
      return;
    }

    if (stmt.k === 'while') {
      for (;;) {
        this.emitLoopLine(line);
        if (!this.truthy(this.evalExpr(stmt.test, frame), line)) break;
        if (this.execLoopBody(stmt.body, frame)) break;
      }
      return;
    }

    for (;;) {
      if (this.execLoopBody(stmt.body, frame)) break;
      this.emitLoopLine(line);
      if (!this.truthy(this.evalExpr(stmt.test, frame), line)) break;
    }
  }

  private emitLoopLine(line: number): void {
    this.tick(line);
    this.emit('line', line, this.lineMessage(line));
  }

  /** Runs one iteration; `true` means the body asked to break out of the loop. */
  private execLoopBody(body: Stmt, frame: Frame): boolean {
    try {
      this.execStmt(body, frame);
      return false;
    } catch (signal) {
      if (signal instanceof BreakSignal) return true;
      if (signal instanceof ContinueSignal) return false;
      throw signal;
    }
  }

  /** Runs a function body; a `return` comes back as a signal instead of unwinding the caller. */
  private executeBody(definition: FuncDef, frame: Frame): ReturnSignal | null {
    try {
      for (const statement of bodyOf(definition)) this.execStmt(statement, frame);
      return null;
    } catch (signal) {
      if (signal instanceof ReturnSignal) return signal;
      throw signal;
    }
  }

  private execDecl(type: TypeRef, items: DeclItem[], frame: Frame): void {
    const scope = frame.scopes[frame.scopes.length - 1];
    for (const item of items) {
      if (item.byRef) {
        if (!item.init) {
          throw new CppRuntimeError(`reference '${item.name}' needs an existing variable`, item.line);
        }
        const lvalue = this.resolveLValue(item.init, frame, item.line);
        if (lvalue.kind !== 'cell') {
          throw new CppRuntimeError('passing an element by reference is not supported yet', item.line);
        }
        scope.set(item.name, lvalue.cell);
        continue;
      }
      scope.set(item.name, { val: this.initialValue(type, item, frame) });
    }
  }

  private initialValue(type: TypeRef, item: DeclItem, frame: Frame): Val {
    const init = item.init;

    if (type.base === 'auto') {
      if (!init) throw new CppRuntimeError(`'${item.name}' needs an initial value with auto`, item.line);
      if (init.k === 'initList') {
        return { t: 'seq', items: init.items.map((entry) => this.evalExpr(entry, frame)), vector: false };
      }
      return copyVal(this.evalExpr(init, frame));
    }

    if (item.isArray) {
      const values: Val[] = [];
      if (init && init.k === 'initList') {
        for (const entry of init.items) values.push(this.coerce(this.evalExpr(entry, frame), type, item.line));
      } else if (init) {
        throw new CppRuntimeError('an array can only be initialised with a braced list', item.line);
      }
      let size = values.length;
      if (item.arraySize) size = this.intOf(this.evalExpr(item.arraySize, frame), item.line);
      if (size <= 0) throw new CppRuntimeError(`array '${item.name}' needs a positive size`, item.line);
      if (size > 100000) throw new CppRuntimeError(`array '${item.name}' is too large to trace`, item.line);
      while (values.length < size) values.push(this.defaultValue(type));
      if (values.length > size) values.length = size;
      return { t: 'seq', items: values, vector: false };
    }

    if (type.base === 'vector') {
      const elementType = type.inner ?? { base: 'int' };
      const items: Val[] = [];
      if (init && init.k === 'initList') {
        for (const entry of init.items) {
          items.push(this.coerce(this.evalExpr(entry, frame), elementType, item.line));
        }
      } else if (init && init.k === 'ctorArgs') {
        const args = init.args.map((entry) => this.evalExpr(entry, frame));
        if (args.length > 0) {
          const size = this.intOf(args[0], item.line);
          if (size < 0) throw new CppRuntimeError('a vector size cannot be negative', item.line);
          const fill = args.length > 1 ? this.coerce(args[1], elementType, item.line) : this.defaultValue(elementType);
          for (let index = 0; index < size; index += 1) items.push(copyVal(fill));
        }
      } else if (init) {
        const other = this.evalExpr(init, frame);
        if (other.t !== 'seq') {
          throw new CppRuntimeError('a vector needs a braced list, a size or another vector', item.line);
        }
        return { t: 'seq', items: other.items.map(copyVal), vector: true };
      }
      return { t: 'seq', items, vector: true };
    }

    if (!init) return this.defaultValue(type);
    return this.coerce(this.evalExpr(init, frame), type, item.line);
  }

  private defaultValue(type: TypeRef): Val {
    switch (type.base) {
      case 'int':
      case 'long':
      case 'short':
        return { t: 'int', v: 0 };
      case 'double':
        return { t: 'double', v: 0 };
      case 'char':
        return { t: 'char', v: '\0' };
      case 'bool':
        return { t: 'bool', v: false };
      case 'string':
        return { t: 'string', v: '' };
      case 'vector':
        return { t: 'seq', items: [], vector: true };
      default:
        return VOID;
    }
  }

  // --------------------------------------------------------- expressions

  private evalExpr(expr: Expr, frame: Frame): Val {
    switch (expr.k) {
      case 'num':
        return expr.isFloat ? { t: 'double', v: expr.value } : { t: 'int', v: Math.trunc(expr.value) };
      case 'str':
        return { t: 'string', v: expr.value };
      case 'char':
        return { t: 'char', v: expr.value };
      case 'bool':
        return { t: 'bool', v: expr.value };
      case 'null':
        return { t: 'null' };
      case 'initList':
        throw new CppRuntimeError('a braced list is only valid in a declaration', expr.line);
      case 'ctorArgs':
        throw new CppRuntimeError('constructor arguments are only valid in a declaration', expr.line);
      case 'name':
        return this.evalName(expr.name, expr.line, frame);
      case 'index': {
        const base = this.evalExpr(expr.object, frame);
        if (base.t === 'string') {
          const index = this.intOf(this.evalExpr(expr.index, frame), expr.line);
          if (index < 0 || index >= base.v.length) {
            throw new CppRuntimeError(`index ${index} is out of range for a string of length ${base.v.length}`, expr.line);
          }
          return { t: 'char', v: base.v[index] };
        }
        const items = this.sequenceItems(base, expr.line);
        const index = this.intOf(this.evalExpr(expr.index, frame), expr.line);
        if (index < 0 || index >= items.length) {
          throw new CppRuntimeError(`index ${index} is out of range (size ${items.length})`, expr.line);
        }
        return items[index];
      }
      case 'unary': {
        if (expr.op === '++' || expr.op === '--') {
          const lvalue = this.resolveLValue(expr.operand, frame, expr.line);
          const next = this.increment(this.readLValue(lvalue), expr.op === '++' ? 1 : -1, expr.line);
          this.writeLValue(lvalue, next);
          return next;
        }
        const value = this.evalExpr(expr.operand, frame);
        if (expr.op === '!') return { t: 'bool', v: !this.truthy(value, expr.line) };
        if (expr.op === '-') {
          if (value.t === 'int') return { t: 'int', v: -value.v };
          if (value.t === 'double') return { t: 'double', v: -value.v };
          throw new CppRuntimeError('unary - needs a number', expr.line);
        }
        return value;
      }
      case 'postfix': {
        const lvalue = this.resolveLValue(expr.operand, frame, expr.line);
        const previous = this.readLValue(lvalue);
        this.writeLValue(lvalue, this.increment(previous, expr.op === '++' ? 1 : -1, expr.line));
        return previous;
      }
      case 'binary': {
        const left = this.evalExpr(expr.left, frame);
        // `cin >> x` reads into a variable, so the right side must not be evaluated first.
        if (expr.op === '>>' && left.t === 'cin') return this.readInto(expr.right, frame, expr.line);
        return this.binary(expr.op, left, this.evalExpr(expr.right, frame), expr.line);
      }
      case 'assign': {
        const value = this.evalExpr(expr.value, frame);
        const lvalue = this.resolveLValue(expr.target, frame, expr.line);
        if (expr.op === '=') {
          this.writeLValue(lvalue, value);
          return value;
        }
        const next = this.binary(expr.op.slice(0, -1), this.readLValue(lvalue), value, expr.line);
        this.writeLValue(lvalue, next);
        return next;
      }
      case 'ternary':
        return this.truthy(this.evalExpr(expr.test, frame), expr.line)
          ? this.evalExpr(expr.then, frame)
          : this.evalExpr(expr.otherwise, frame);
      case 'cast':
        return this.coerce(this.evalExpr(expr.operand, frame), expr.type, expr.line);
      case 'call':
        return this.evalCall(expr, frame);
      case 'method':
        return this.evalMethod(expr, frame);
    }
  }

  private evalName(name: string, line: number, frame: Frame): Val {
    if (name === 'cout' || name === 'cerr') return COUT;
    if (name === 'cin') return CIN;
    if (name === 'endl') return ENDL;
    return this.lookup(name, line, frame).val;
  }

  private evalCall(expr: Extract<Expr, { k: 'call' }>, frame: Frame): Val {
    if (expr.callee.k !== 'name') {
      throw new CppRuntimeError('only named functions can be called', expr.line);
    }
    const name = expr.callee.name;

    if (name === 'swap') {
      if (expr.args.length !== 2) throw new CppRuntimeError('swap needs exactly two values', expr.line);
      const first = this.resolveLValue(expr.args[0], frame, expr.line);
      const second = this.resolveLValue(expr.args[1], frame, expr.line);
      const a = this.readLValue(first);
      const b = this.readLValue(second);
      this.writeLValue(first, b);
      this.writeLValue(second, a);
      this.mutations += 1;
      return VOID;
    }

    if (name === 'sort' || name === 'reverse') return this.rangeAlgorithm(name, expr, frame);

    const args = expr.args.map((arg) => this.evalExpr(arg, frame));

    if (name === 'printf') {
      if (args.length === 0) throw new CppRuntimeError('printf needs a format string', expr.line);
      this.write(printfFormat(coutText(args[0]), args.slice(1)));
      return { t: 'int', v: 0 };
    }
    if (name === 'puts') {
      this.write(`${args.length ? coutText(args[0]) : ''}\n`);
      return { t: 'int', v: 0 };
    }
    if (BUILTIN_FUNCTIONS.has(name)) return this.builtin(name, args, expr.line);

    const definition = this.program.functions.get(name);
    if (!definition) {
      throw new CppRuntimeError(
        name === 'getline'
          ? 'getline is not supported: cin >> reads one word at a time'
          : this.program.prototypes.has(name)
            ? `function '${name}' is declared but never defined`
            : `'${name}' is not a known function in the code lab`,
        expr.line,
      );
    }
    return this.callUser(definition, expr.args, args, expr.line, frame);
  }

  private callUser(
    definition: FuncDef,
    argExprs: Expr[],
    args: Val[],
    line: number,
    caller: Frame,
  ): Val {
    if (this.frames.length >= MAX_DEPTH) {
      throw new CppRuntimeError('stack overflow: the recursion is too deep', line);
    }
    if (args.length > definition.params.length) {
      throw new CppRuntimeError(`'${definition.name}' takes ${definition.params.length} argument(s)`, line);
    }

    const frame: Frame = { name: definition.name, args: [], scopes: [new Map()] };
    const scope = frame.scopes[0];

    definition.params.forEach((param, index) => {
      const argument = argExprs[index];
      if (param.byRef || param.isArray) {
        if (!argument) {
          throw new CppRuntimeError(`missing argument '${param.name}' in the call to ${definition.name}`, line);
        }
        const lvalue = this.resolveLValue(argument, caller, line);
        if (lvalue.kind !== 'cell') {
          throw new CppRuntimeError('passing an element by reference is not supported yet', line);
        }
        scope.set(param.name, lvalue.cell);
        frame.args.push({ name: param.name, val: copyVal(lvalue.cell.val) });
        return;
      }
      const value = args[index];
      if (value === undefined) {
        throw new CppRuntimeError(`missing argument '${param.name}' in the call to ${definition.name}`, line);
      }
      const coerced = param.type.base === 'auto' ? copyVal(value) : this.coerce(copyVal(value), param.type, line);
      scope.set(param.name, { val: coerced });
      frame.args.push({ name: param.name, val: coerced });
    });

    const argumentText = frame.args.map((arg) => `${arg.name}=${formatValue(arg.val)}`).join(', ');
    this.frames.push(frame);
    this.emit('call', definition.line, `Calling ${definition.name}(${argumentText})`);

    let returned: Val = VOID;
    try {
      const signal = this.executeBody(definition, frame);
      if (signal) returned = signal.value;
      const text =
        returned.t === 'void'
          ? `${definition.name} returned`
          : `${definition.name} returned ${formatValue(returned)}`;
      this.emit('return', signal?.line ?? definition.line, text);
    } finally {
      this.frames.pop();
    }
    return returned;
  }

  /** `sort(v.begin(), v.end())` and `reverse(v.begin(), v.end())`. */
  private rangeAlgorithm(
    name: 'sort' | 'reverse',
    expr: Extract<Expr, { k: 'call' }>,
    frame: Frame,
  ): Val {
    const line = expr.line;
    if (expr.args.length !== 2) {
      throw new CppRuntimeError(`${name} needs two iterators, like ${name}(v.begin(), v.end())`, line);
    }
    const from = this.evalExpr(expr.args[0], frame);
    const to = this.evalExpr(expr.args[1], frame);
    if (from.t !== 'iter' || to.t !== 'iter') {
      throw new CppRuntimeError(`${name} needs iterators: write ${name}(v.begin(), v.end())`, line);
    }
    if (from.seq !== to.seq) {
      throw new CppRuntimeError(`the two iterators given to ${name} belong to different vectors`, line);
    }
    if (from.atEnd || !to.atEnd) {
      throw new CppRuntimeError(`only a whole vector is supported: write ${name}(v.begin(), v.end())`, line);
    }

    if (name === 'reverse') from.seq.items.reverse();
    else from.seq.items.sort((left, right) => compareForSort(left, right, line));
    this.mutations += 1;
    return VOID;
  }

  private evalMethod(expr: Extract<Expr, { k: 'method' }>, frame: Frame): Val {
    const object = this.evalExpr(expr.object, frame);
    const args = expr.args.map((arg) => this.evalExpr(arg, frame));
    const line = expr.line;

    if (object.t === 'seq') {
      const items = object.items;
      if (!object.vector && (expr.name === 'push_back' || expr.name === 'pop_back' || expr.name === 'resize')) {
        throw new CppRuntimeError(`'${expr.name}' needs a vector: a C array has a fixed size`, line);
      }
      switch (expr.name) {
        case 'size':
        case 'length':
          return { t: 'int', v: items.length };
        case 'empty':
          return { t: 'bool', v: items.length === 0 };
        case 'push_back':
          items.push(copyVal(requireArg(args, 0, 'push_back', line)));
          this.mutations += 1;
          return VOID;
        case 'pop_back':
          if (!items.length) throw new CppRuntimeError('pop_back() on an empty vector', line);
          items.pop();
          this.mutations += 1;
          return VOID;
        case 'clear':
          items.length = 0;
          this.mutations += 1;
          return VOID;
        case 'front':
          if (!items.length) throw new CppRuntimeError('front() on an empty vector', line);
          return copyVal(items[0]);
        case 'back':
          if (!items.length) throw new CppRuntimeError('back() on an empty vector', line);
          return copyVal(items[items.length - 1]);
        case 'at': {
          const index = this.intOf(requireArg(args, 0, 'at', line), line);
          if (index < 0 || index >= items.length) {
            throw new CppRuntimeError(`at(${index}) is out of range (size ${items.length})`, line);
          }
          return copyVal(items[index]);
        }
        case 'begin':
        case 'end': {
          if (!object.vector) {
            throw new CppRuntimeError(`'${expr.name}' needs a vector: a C array has no iterators`, line);
          }
          if (args.length) throw new CppRuntimeError(`${expr.name}() takes no arguments`, line);
          const label = expr.object.k === 'name' ? expr.object.name : 'vector';
          return { t: 'iter', seq: object, atEnd: expr.name === 'end', label };
        }
        case 'resize': {
          const size = this.intOf(requireArg(args, 0, 'resize', line), line);
          if (size < 0) throw new CppRuntimeError('resize needs a non-negative size', line);
          const fill = args.length > 1 ? args[1] : this.defaultValue({ base: 'int' });
          while (items.length < size) items.push(copyVal(fill));
          items.length = size;
          this.mutations += 1;
          return VOID;
        }
        default:
          throw new CppRuntimeError(`vector has no '${expr.name}' method in the code lab`, line);
      }
    }

    if (object.t === 'string') {
      switch (expr.name) {
        case 'size':
        case 'length':
          return { t: 'int', v: object.v.length };
        case 'empty':
          return { t: 'bool', v: object.v.length === 0 };
        case 'substr': {
          const start = this.intOf(requireArg(args, 0, 'substr', line), line);
          const length = args.length > 1 ? this.intOf(args[1], line) : object.v.length - start;
          if (start < 0 || start > object.v.length) {
            throw new CppRuntimeError(`substr starts outside the string (length ${object.v.length})`, line);
          }
          return { t: 'string', v: object.v.slice(start, start + length) };
        }
        case 'find': {
          const needle = coutText(requireArg(args, 0, 'find', line));
          return { t: 'int', v: object.v.indexOf(needle) };
        }
        case 'at': {
          const index = this.intOf(requireArg(args, 0, 'at', line), line);
          if (index < 0 || index >= object.v.length) {
            throw new CppRuntimeError(`at(${index}) is out of range (length ${object.v.length})`, line);
          }
          return { t: 'char', v: object.v[index] };
        }
        case 'push_back':
          object.v += coutText(requireArg(args, 0, 'push_back', line));
          this.mutations += 1;
          return VOID;
        case 'append':
          object.v += coutText(requireArg(args, 0, 'append', line));
          this.mutations += 1;
          return VOID;
        default:
          throw new CppRuntimeError(`string has no '${expr.name}' method in the code lab`, line);
      }
    }

    throw new CppRuntimeError(`'${expr.name}' is not a method the code lab supports`, line);
  }

  private builtin(name: string, args: Val[], line: number): Val {
    const first = args[0];
    switch (name) {
      case 'abs':
        if (!first) throw new CppRuntimeError('abs needs one number', line);
        if (first.t === 'int') return { t: 'int', v: Math.abs(first.v) };
        if (first.t === 'double') return { t: 'double', v: Math.abs(first.v) };
        throw new CppRuntimeError('abs needs a number', line);
      case 'min':
      case 'max': {
        const second = args[1];
        if (!first || !second) throw new CppRuntimeError(`${name} needs two numbers`, line);
        const a = this.numberOf(first, line);
        const b = this.numberOf(second, line);
        const pick = name === 'min' ? Math.min(a, b) : Math.max(a, b);
        const isDouble = first.t === 'double' || second.t === 'double';
        return isDouble ? { t: 'double', v: pick } : { t: 'int', v: Math.trunc(pick) };
      }
      case 'sqrt':
        if (!first) throw new CppRuntimeError('sqrt needs one number', line);
        return { t: 'double', v: Math.sqrt(this.numberOf(first, line)) };
      case 'pow':
        if (!first || !args[1]) throw new CppRuntimeError('pow needs two numbers', line);
        return { t: 'double', v: this.numberOf(first, line) ** this.numberOf(args[1], line) };
      case 'to_string':
        if (!first) throw new CppRuntimeError('to_string needs a value', line);
        return { t: 'string', v: coutText(first) };
      case 'stoi':
        if (!first) throw new CppRuntimeError('stoi needs a string', line);
        return { t: 'int', v: Number.parseInt(coutText(first), 10) || 0 };
      default:
        throw new CppRuntimeError(`'${name}' is not available here`, line);
    }
  }

  private binary(op: string, left: Val, right: Val, line: number): Val {
    if (left.t === 'cout') {
      if (op !== '<<') throw new CppRuntimeError(`cannot use '${op}' on cout`, line);
      this.write(right.t === 'endl' ? '\n' : coutText(right));
      return left;
    }
    if (left.t === 'cin') {
      throw new CppRuntimeError('cin works with >> only, as in cin >> n;', line);
    }
    if (left.t === 'endl' || right.t === 'endl') {
      throw new CppRuntimeError('endl can only be sent to cout', line);
    }
    if (left.t === 'iter' || right.t === 'iter') {
      throw new CppRuntimeError(
        'iterator arithmetic is not supported: give sort and reverse v.begin() and v.end()',
        line,
      );
    }

    if (op === '<<' || op === '>>') {
      const a = this.intOf(left, line);
      const b = this.intOf(right, line);
      return { t: 'int', v: op === '<<' ? a * 2 ** b : Math.floor(a / 2 ** b) };
    }
    if (op === '&&') return { t: 'bool', v: this.truthy(left, line) && this.truthy(right, line) };
    if (op === '||') return { t: 'bool', v: this.truthy(left, line) || this.truthy(right, line) };
    if (op === '==') return { t: 'bool', v: this.equals(left, right, line) };
    if (op === '!=') return { t: 'bool', v: !this.equals(left, right, line) };
    if (op === '<' || op === '<=' || op === '>' || op === '>=') {
      const order = this.compare(left, right, line);
      if (op === '<') return { t: 'bool', v: order < 0 };
      if (op === '<=') return { t: 'bool', v: order <= 0 };
      if (op === '>') return { t: 'bool', v: order > 0 };
      return { t: 'bool', v: order >= 0 };
    }

    if (left.t === 'string' || right.t === 'string') {
      if (op !== '+') throw new CppRuntimeError(`cannot use '${op}' on a string`, line);
      return { t: 'string', v: `${coutText(left)}${coutText(right)}` };
    }

    if (op === '%') {
      const a = this.intOf(left, line);
      const b = this.intOf(right, line);
      if (b === 0) throw new CppRuntimeError('modulo by zero', line);
      return { t: 'int', v: a % b };
    }

    const a = this.numberOf(left, line);
    const b = this.numberOf(right, line);
    const isDouble = left.t === 'double' || right.t === 'double';

    switch (op) {
      case '+':
        return isDouble ? { t: 'double', v: a + b } : { t: 'int', v: a + b };
      case '-':
        return isDouble ? { t: 'double', v: a - b } : { t: 'int', v: a - b };
      case '*':
        return isDouble ? { t: 'double', v: a * b } : { t: 'int', v: a * b };
      case '/':
        if (b === 0) throw new CppRuntimeError('division by zero', line);
        return isDouble ? { t: 'double', v: a / b } : { t: 'int', v: Math.trunc(a / b) };
      default:
        throw new CppRuntimeError(`operator '${op}' is not supported`, line);
    }
  }

  /** `cin >> x`: read the next input token into the variable on the right. */
  private readInto(target: Expr, frame: Frame, line: number): Val {
    const lvalue = this.resolveLValue(target, frame, line);
    const token = this.inputTokens[this.inputIndex];
    if (token === undefined) {
      throw new CppRuntimeError(
        'cin >> needs more input: add the values in the Input box under the editor',
        line,
      );
    }
    this.inputIndex += 1;
    this.writeLValue(lvalue, this.parseInput(token, this.readLValue(lvalue), line));
    this.mutations += 1;
    return CIN;
  }

  private parseInput(token: string, target: Val, line: number): Val {
    switch (target.t) {
      case 'int': {
        if (!/^[+-]?\d+$/.test(token)) {
          throw new CppRuntimeError(`cin >> expected a whole number, but the input has "${token}"`, line);
        }
        return { t: 'int', v: Number(token) };
      }
      case 'double': {
        if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(token)) {
          throw new CppRuntimeError(`cin >> expected a number, but the input has "${token}"`, line);
        }
        return { t: 'double', v: Number(token) };
      }
      case 'char':
        return { t: 'char', v: token[0] };
      case 'bool':
        if (token === '1' || token === 'true') return { t: 'bool', v: true };
        if (token === '0' || token === 'false') return { t: 'bool', v: false };
        throw new CppRuntimeError(`cin >> expected true or false, but the input has "${token}"`, line);
      case 'string':
        return { t: 'string', v: token };
      default:
        throw new CppRuntimeError('cin >> can fill an int, double, char, bool or string', line);
    }
  }

  private equals(left: Val, right: Val, line: number): boolean {
    if (left.t === 'seq' || right.t === 'seq') {
      if (left.t !== 'seq' || right.t !== 'seq') return false;
      if (left.items.length !== right.items.length) return false;
      return left.items.every((item, index) => this.equals(item, right.items[index], line));
    }
    if (left.t === 'string' || right.t === 'string') return coutText(left) === coutText(right);
    if (left.t === 'null' || right.t === 'null') return left.t === right.t;
    if (left.t === 'bool' && right.t === 'bool') return left.v === right.v;
    return this.numberOf(left, line) === this.numberOf(right, line);
  }

  private compare(left: Val, right: Val, line: number): number {
    if (left.t === 'string' || right.t === 'string') {
      const a = coutText(left);
      const b = coutText(right);
      return a < b ? -1 : a > b ? 1 : 0;
    }
    const a = this.numberOf(left, line);
    const b = this.numberOf(right, line);
    return a < b ? -1 : a > b ? 1 : 0;
  }

  private increment(value: Val, amount: number, line: number): Val {
    if (value.t === 'int') return { t: 'int', v: value.v + amount };
    if (value.t === 'double') return { t: 'double', v: value.v + amount };
    if (value.t === 'char') return { t: 'char', v: String.fromCharCode(value.v.charCodeAt(0) + amount) };
    throw new CppRuntimeError('++ and -- need a number', line);
  }

  // ----------------------------------------------------------- lvalues

  private resolveLValue(target: Expr, frame: Frame, line: number): LValue {
    if (target.k === 'name') {
      return { kind: 'cell', cell: this.lookup(target.name, line, frame) };
    }
    if (target.k === 'index') {
      const base = this.evalExpr(target.object, frame);
      const index = this.intOf(this.evalExpr(target.index, frame), line);
      if (base.t === 'string') {
        if (target.object.k !== 'name') {
          throw new CppRuntimeError('only a string variable can have its characters assigned', line);
        }
        if (index < 0 || index >= base.v.length) {
          throw new CppRuntimeError(`index ${index} is out of range for a string of length ${base.v.length}`, line);
        }
        return { kind: 'char', cell: this.lookup(target.object.name, line, frame), index, line };
      }
      const items = this.sequenceItems(base, line);
      if (index < 0 || index >= items.length) {
        throw new CppRuntimeError(`index ${index} is out of range (size ${items.length})`, line);
      }
      if (base.t !== 'seq') throw new CppRuntimeError('index assignment needs an array or vector', line);
      return { kind: 'item', seq: base, index };
    }
    throw new CppRuntimeError('this expression cannot be assigned to', line);
  }

  private readLValue(lvalue: LValue): Val {
    if (lvalue.kind === 'cell') return lvalue.cell.val;
    if (lvalue.kind === 'item') return lvalue.seq.items[lvalue.index];
    const text = lvalue.cell.val;
    return { t: 'char', v: text.t === 'string' ? text.v[lvalue.index] : '\0' };
  }

  private writeLValue(lvalue: LValue, value: Val): void {
    if (lvalue.kind === 'cell') {
      lvalue.cell.val = copyVal(value);
      return;
    }
    if (lvalue.kind === 'item') {
      lvalue.seq.items[lvalue.index] = copyVal(value);
      return;
    }
    const text = lvalue.cell.val;
    if (text.t !== 'string') throw new CppRuntimeError('this value is no longer a string', lvalue.line);
    const char = value.t === 'char' ? value.v : String.fromCharCode(this.intOf(value, lvalue.line));
    lvalue.cell.val = { t: 'string', v: text.v.slice(0, lvalue.index) + char + text.v.slice(lvalue.index + 1) };
  }

  // ------------------------------------------------------------- scopes

  private lookup(name: string, line: number, frame: Frame): Cell {
    for (let index = frame.scopes.length - 1; index >= 0; index -= 1) {
      const found = frame.scopes[index].get(name);
      if (found) return found;
    }
    const global = this.globals.get(name);
    if (global) return global;
    throw new CppRuntimeError(`'${name}' was not declared in this scope`, line);
  }

  private initGlobals(): void {
    if (this.program.globals.length === 0) return;
    const frame: Frame = { name: '(globals)', args: [], scopes: [new Map()] };
    this.frames.push(frame);
    try {
      for (const group of this.program.globals) {
        for (const item of group.items) {
          if (item.byRef) throw new CppRuntimeError('a global cannot be a reference', item.line);
          this.globals.set(item.name, { val: this.initialValue(group.type, item, frame) });
        }
      }
    } finally {
      this.frames.pop();
    }
  }

  // ---------------------------------------------------------- coercion

  private truthy(value: Val, line: number): boolean {
    switch (value.t) {
      case 'bool':
        return value.v;
      case 'int':
      case 'double':
        return value.v !== 0;
      case 'char':
        return value.v !== '\0';
      case 'string':
        return value.v.length > 0;
      case 'seq':
        return value.items.length > 0;
      case 'null':
        return false;
      case 'cin':
        throw new CppRuntimeError('cin >> n works as a statement; reading input in a condition is not supported', line);
      default:
        throw new CppRuntimeError('this value cannot be used as a condition', line);
    }
  }

  private numberOf(value: Val, line: number): number {
    switch (value.t) {
      case 'int':
      case 'double':
        return value.v;
      case 'bool':
        return value.v ? 1 : 0;
      case 'char':
        return value.v.charCodeAt(0);
      default:
        throw new CppRuntimeError('this value is not a number', line);
    }
  }

  private intOf(value: Val, line: number): number {
    return Math.trunc(this.numberOf(value, line));
  }

  private coerce(value: Val, type: TypeRef, line: number): Val {
    switch (type.base) {
      case 'int':
      case 'long':
      case 'short':
        return { t: 'int', v: this.intOf(value, line) };
      case 'double':
        return { t: 'double', v: this.numberOf(value, line) };
      case 'bool':
        return { t: 'bool', v: this.truthy(value, line) };
      case 'char': {
        if (value.t === 'char') return value;
        if (value.t === 'string') return { t: 'char', v: value.v[0] ?? '\0' };
        return { t: 'char', v: String.fromCharCode(this.intOf(value, line)) };
      }
      case 'string': {
        if (value.t === 'string') return value;
        if (value.t === 'char') return { t: 'string', v: value.v };
        throw new CppRuntimeError('only a string or a char can initialise a string', line);
      }
      case 'vector': {
        if (value.t !== 'seq') throw new CppRuntimeError('this value is not a vector', line);
        return copyVal(value);
      }
      case 'auto':
        return copyVal(value);
      default:
        throw new CppRuntimeError(`cannot convert a value to ${type.base}`, line);
    }
  }

  private sequenceItems(value: Val, line: number): Val[] {
    if (value.t === 'seq') return value.items;
    throw new CppRuntimeError('this value is not an array or vector (strings need an index)', line);
  }
}

function bodyOf(definition: FuncDef): Stmt[] {
  return definition.body.k === 'block' ? definition.body.body : [definition.body];
}

function requireArg(args: Val[], index: number, method: string, line: number): Val {
  const value = args[index];
  if (!value) throw new CppRuntimeError(`${method}() needs an argument`, line);
  return value;
}

function describeError(thrown: unknown): { message: string; line: number } | null {
  if (thrown instanceof CppRuntimeError) {
    if (thrown.kind === 'timeout') return { message: thrown.message, line: thrown.line };
    return { message: `RuntimeError: ${thrown.message}`, line: thrown.line };
  }
  if (thrown instanceof RangeError) {
    return { message: `RuntimeError: ${thrown.message}`, line: 1 };
  }
  return null;
}

/** A deliberately small printf: %d %i %s %c %f %%, with width and precision. */
function printfFormat(format: string, args: Val[]): string {
  let out = '';
  let argIndex = 0;

  for (let index = 0; index < format.length; index += 1) {
    const char = format[index];
    if (char !== '%') {
      out += char;
      continue;
    }
    const next = format[index + 1];
    if (next === '%') {
      out += '%';
      index += 1;
      continue;
    }

    let cursor = index + 1;
    let spec = '';
    while (cursor < format.length && /[-+ 0-9.#lh]/.test(format[cursor])) {
      spec += format[cursor];
      cursor += 1;
    }
    const conversion = format[cursor];
    const value = args[argIndex];
    argIndex += 1;
    if (conversion === undefined || value === undefined) {
      out += spec;
      continue;
    }

    const widthMatch = /(\d+)/.exec(spec.replace(/\.\d+/, ''));
    const precisionMatch = /\.(\d+)/.exec(spec);
    const width = widthMatch ? Number(widthMatch[1]) : 0;
    const leftAlign = spec.includes('-');

    let text: string;
    switch (conversion) {
      case 'd':
      case 'i':
        text = String(Math.trunc(numberOfRaw(value)));
        break;
      case 'f': {
        const digits = precisionMatch ? Number(precisionMatch[1]) : 6;
        text = numberOfRaw(value).toFixed(digits);
        break;
      }
      case 'c':
        text = value.t === 'int' ? String.fromCharCode(value.v) : coutText(value)[0] ?? '';
        break;
      case 's':
        text = coutText(value);
        break;
      default:
        text = coutText(value);
        break;
    }

    if (width > text.length) {
      const padding = ' '.repeat(width - text.length);
      text = leftAlign ? text + padding : padding + text;
    }
    out += text;
    index = cursor;
  }

  return out;
}

/** Sort order for numbers, characters and booleans; strings compare as text. */
function compareForSort(left: Val, right: Val, line: number): number {
  if (left.t === 'string' && right.t === 'string') {
    return left.v < right.v ? -1 : left.v > right.v ? 1 : 0;
  }
  const first = numberOfRaw(left);
  const second = numberOfRaw(right);
  if (Number.isNaN(first) || Number.isNaN(second)) {
    throw new CppRuntimeError('sort can only order numbers, characters and strings', line);
  }
  return first - second;
}

function numberOfRaw(value: Val): number {
  if (value.t === 'int' || value.t === 'double') return value.v;
  if (value.t === 'char') return value.v.charCodeAt(0);
  if (value.t === 'bool') return value.v ? 1 : 0;
  return Number.NaN;
}
