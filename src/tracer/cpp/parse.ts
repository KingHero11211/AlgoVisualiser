/**
 * Recursive-descent parser for the traced C++ subset.
 *
 * It covers declarations, functions (including recursion and by-reference
 * parameters), if/else, the three loops, range-for, arrays, vectors, strings,
 * cout chains and the usual expression precedence. Anything outside that subset
 * fails with a syntax error that names the line, so the page can explain itself
 * instead of guessing.
 */

import type { DeclItem, Expr, FuncDef, GlobalGroup, Param, Program, Stmt, TypeRef } from './ast';
import { CppSyntaxError } from './errors';
import { tokenize } from './tokenize';
import type { Token } from './tokenize';

const BASE_TYPES = new Set([
  'int',
  'long',
  'short',
  'char',
  'double',
  'float',
  'bool',
  'void',
  'unsigned',
  'signed',
  'auto',
  'string',
  'size_t',
  'int8_t',
  'int16_t',
  'int32_t',
  'int64_t',
  'uint32_t',
  'uint64_t',
]);

const UNSUPPORTED_KEYWORDS: Record<string, string> = {
  struct: 'structs',
  class: 'classes',
  enum: 'enums',
  template: 'templates',
  typedef: 'typedefs',
  union: 'unions',
  switch: 'switch',
  case: 'switch',
  default: 'switch',
  goto: 'goto',
  try: 'try/catch',
  throw: 'throw',
  delete: 'manual memory management',
  new: 'manual memory management',
  namespace: 'namespaces',
};

const BINARY_LEVELS: string[][] = [
  ['||'],
  ['&&'],
  ['==', '!='],
  ['<', '<=', '>', '>='],
  ['<<', '>>'],
  ['+', '-'],
  ['*', '/', '%'],
];

const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=']);

export class Parser {
  private readonly tokens: Token[];
  private position = 0;

  constructor(source: string) {
    this.tokens = tokenize(source);
  }

  parseProgram(): Program {
    const program: Program = { functions: new Map(), prototypes: new Set(), globals: [] };

    while (this.peek().kind !== 'eof') {
      if (this.isOp(';')) {
        this.next();
        continue;
      }
      if (this.isId('using')) {
        this.skipToSemicolon();
        continue;
      }
      const token = this.peek();
      if (token.kind === 'id' && UNSUPPORTED_KEYWORDS[token.text]) {
        throw new CppSyntaxError(
          `${UNSUPPORTED_KEYWORDS[token.text]} are not supported in the code lab yet`,
          token.line,
        );
      }
      const line = token.line;
      const type = this.parseType();
      const nameToken = this.expectId('a function or variable name');

      if (this.isOp('(')) {
        const params = this.parseParams();
        const definition: FuncDef = { name: nameToken.text, params, body: { k: 'block', body: [], line }, line, returnType: type };
        if (this.isOp(';')) {
          this.next();
          program.prototypes.add(nameToken.text);
          continue;
        }
        if (!this.isOp('{')) this.fail("Expected '{' or ';' after the parameter list");
        definition.body = this.parseBlock();
        program.functions.set(nameToken.text, definition);
        continue;
      }

      const items: DeclItem[] = [this.parseDeclaratorTail(nameToken.text, line)];
      while (this.isOp(',')) {
        this.next();
        items.push(this.parseDeclarator(line));
      }
      this.expectOp(';');
      const group: GlobalGroup = { type, items, line };
      program.globals.push(group);
    }

    return program;
  }

  // ------------------------------------------------------------------ types

  private isTypeStart(offset = 0): boolean {
    const token = this.peek(offset);
    if (token.kind !== 'id') return false;
    return token.text === 'const' || token.text === 'std' || token.text === 'vector' || BASE_TYPES.has(token.text);
  }

  private parseType(): TypeRef {
    let isConst = false;
    while (this.isId('const')) {
      this.next();
      isConst = true;
    }
    if (this.isId('std') && this.isOp('::', 1)) {
      this.next();
      this.next();
    }

    let unsigned = false;
    if (this.isId('unsigned') || this.isId('signed')) {
      unsigned = this.next().text === 'unsigned';
      if (this.isOp('::')) {
        // `unsigned::x` is not a type.
        this.fail('Expected a type');
      }
    }

    const token = this.peek();
    if (token.kind !== 'id') this.fail('Expected a type');

    // `unsigned x` (no type after the specifier) is `unsigned int`.
    if ((unsigned || isConst) && !BASE_TYPES.has(token.text) && token.text !== 'vector' && token.text !== 'std') {
      return { base: 'int' };
    }

    if (token.text === 'vector') {
      this.next();
      this.expectOp('<');
      const inner = this.parseType();
      if (this.isOp('>>')) {
        throw new CppSyntaxError('nested templates like vector<vector<int>> are not supported yet', this.peek().line);
      }
      this.expectOp('>');
      return { base: 'vector', inner };
    }

    this.next();
    let base = token.text;

    if (base === 'long') {
      if (this.isId('long')) this.next();
      if (this.isId('int')) this.next();
      base = 'long';
    } else if (base === 'short') {
      if (this.isId('int')) this.next();
      base = 'short';
    }

    if (!BASE_TYPES.has(base)) this.fail(`Unsupported type '${token.text}'`);

    return { base: canonicalType(base) };
  }

  // -------------------------------------------------------------- functions

  private parseParams(): Param[] {
    this.expectOp('(');
    const params: Param[] = [];
    if (this.isId('void') && this.isOp(')', 1)) {
      this.next();
      this.expectOp(')');
      return params;
    }
    if (!this.isOp(')')) {
      for (;;) {
        const type = this.parseType();
        let byRef = false;
        if (this.isOp('&')) {
          this.next();
          byRef = true;
        } else if (this.isOp('*')) {
          throw new CppSyntaxError('pointers are not supported in the code lab yet', this.peek().line);
        }
        let name = '';
        if (this.peek().kind === 'id') name = this.next().text;
        let isArray = false;
        if (this.isOp('[')) {
          isArray = true;
          this.next();
          if (!this.isOp(']')) this.parseExpression();
          this.expectOp(']');
        }
        if (this.isOp('=')) {
          throw new CppSyntaxError('default arguments are not supported in the code lab yet', this.peek().line);
        }
        params.push({ name, type, byRef, isArray });
        if (!this.isOp(',')) break;
        this.next();
      }
    }
    this.expectOp(')');
    return params;
  }

  // ------------------------------------------------------------ statements

  private parseBlock(): Stmt {
    const line = this.peek().line;
    this.expectOp('{');
    const body: Stmt[] = [];
    while (!this.isOp('}')) {
      if (this.peek().kind === 'eof') this.fail("Missing closing '}'");
      body.push(this.parseStatement());
    }
    this.expectOp('}');
    return { k: 'block', body, line };
  }

  private parseStatement(): Stmt {
    const token = this.peek();
    const line = token.line;

    if (this.isOp('{')) return this.parseBlock();
    if (this.isOp(';')) {
      this.next();
      return { k: 'noop', line };
    }

    if (token.kind === 'id') {
      if (UNSUPPORTED_KEYWORDS[token.text]) {
        throw new CppSyntaxError(
          `${UNSUPPORTED_KEYWORDS[token.text]} are not supported in the code lab yet`,
          line,
        );
      }
      switch (token.text) {
        case 'if':
          return this.parseIf();
        case 'for':
          return this.parseFor();
        case 'while':
          return this.parseWhile();
        case 'do':
          return this.parseDoWhile();
        case 'return':
          return this.parseReturn();
        case 'break':
          this.next();
          this.expectOp(';');
          return { k: 'break', line };
        case 'continue':
          this.next();
          this.expectOp(';');
          return { k: 'continue', line };
        case 'else':
          throw new CppSyntaxError("'else' without a matching 'if'", line);
        default:
          break;
      }
    }

    if (this.isTypeStart()) return this.parseDeclaration();

    const expr = this.parseExpression();
    this.expectOp(';');
    return { k: 'expr', expr, line };
  }

  private parseIf(): Stmt {
    const line = this.next().line;
    this.expectOp('(');
    const test = this.parseExpression();
    this.expectOp(')');
    const then = this.parseStatement();
    let otherwise: Stmt | null = null;
    if (this.isId('else')) {
      this.next();
      otherwise = this.parseStatement();
    }
    return { k: 'if', test, then, otherwise, line };
  }

  private parseFor(): Stmt {
    const line = this.next().line;
    this.expectOp('(');

    let init: Stmt | null = null;
    if (this.isTypeStart()) {
      const type = this.parseType();
      const item = this.parseDeclarator(line);
      if (this.isOp(':')) {
        this.next();
        const iterable = this.parseExpression();
        this.expectOp(')');
        const body = this.parseStatement();
        return { k: 'forRange', type, item, iterable, body, line };
      }
      const items: DeclItem[] = [item];
      while (this.isOp(',')) {
        this.next();
        items.push(this.parseDeclarator(line));
      }
      init = { k: 'decl', type, items, line };
    } else if (!this.isOp(';')) {
      init = { k: 'expr', expr: this.parseExpression(), line };
    }
    this.expectOp(';');
    const test = this.isOp(';') ? null : this.parseExpression();
    this.expectOp(';');
    const update = this.isOp(')') ? null : this.parseExpression();
    this.expectOp(')');
    const body = this.parseStatement();
    return { k: 'for', init, test, update, body, line };
  }

  private parseWhile(): Stmt {
    const line = this.next().line;
    this.expectOp('(');
    const test = this.parseExpression();
    this.expectOp(')');
    const body = this.parseStatement();
    return { k: 'while', test, body, line };
  }

  private parseDoWhile(): Stmt {
    const line = this.next().line;
    const body = this.parseStatement();
    if (!this.isId('while')) this.fail("Expected 'while' after the body of a do loop");
    this.next();
    this.expectOp('(');
    const test = this.parseExpression();
    this.expectOp(')');
    this.expectOp(';');
    return { k: 'doWhile', body, test, line };
  }

  private parseReturn(): Stmt {
    const line = this.next().line;
    if (this.isOp(';')) {
      this.next();
      return { k: 'return', value: null, line };
    }
    const value = this.parseExpression();
    this.expectOp(';');
    return { k: 'return', value, line };
  }

  private parseDeclaration(): Stmt {
    const line = this.peek().line;
    const type = this.parseType();
    const items: DeclItem[] = [this.parseDeclarator(line)];
    while (this.isOp(',')) {
      this.next();
      items.push(this.parseDeclarator(line));
    }
    this.expectOp(';');
    return { k: 'decl', type, items, line };
  }

  /** `int &r`, `int& r`, `int r` and `int *p` all reach here; `&`/`*` bind to the name. */
  private parseDeclarator(line: number): DeclItem {
    let byRef = false;
    if (this.isOp('&')) {
      this.next();
      byRef = true;
    } else if (this.isOp('*')) {
      throw new CppSyntaxError('pointers are not supported in the code lab yet', this.peek().line);
    }
    const nameToken = this.expectId('a variable name');
    return this.parseDeclaratorTail(nameToken.text, line, byRef);
  }

  private parseDeclaratorTail(name: string, line: number, byRef = false): DeclItem {
    let isArray = false;
    let arraySize: Expr | null = null;
    if (this.isOp('[')) {
      isArray = true;
      this.next();
      if (!this.isOp(']')) arraySize = this.parseExpression();
      this.expectOp(']');
    }
    let init: Expr | null = null;
    if (this.isOp('=')) {
      this.next();
      init = this.isOp('{') ? this.parseBracedInit() : this.parseExpression();
    } else if (this.isOp('{')) {
      init = this.parseBracedInit();
    } else if (this.isOp('(')) {
      this.next();
      init = { k: 'ctorArgs', args: this.parseArguments(')'), line };
    }
    return { name, byRef, isArray, arraySize, init, line };
  }

  // ----------------------------------------------------------- expressions

  private parseExpression(): Expr {
    return this.parseAssignment();
  }

  private parseAssignment(): Expr {
    const left = this.parseTernary();
    const token = this.peek();
    if (token.kind === 'op' && ASSIGN_OPS.has(token.text)) {
      this.next();
      const value = this.parseAssignment();
      return { k: 'assign', op: token.text, target: left, value, line: token.line };
    }
    return left;
  }

  private parseTernary(): Expr {
    const test = this.parseBinary(0);
    if (!this.isOp('?')) return test;
    const token = this.next();
    const then = this.parseExpression();
    this.expectOp(':');
    const otherwise = this.parseAssignment();
    return { k: 'ternary', test, then, otherwise, line: token.line };
  }

  private parseBinary(level: number): Expr {
    if (level >= BINARY_LEVELS.length) return this.parseUnary();
    const operators = BINARY_LEVELS[level];
    let left = this.parseBinary(level + 1);
    for (;;) {
      const token = this.peek();
      if (token.kind !== 'op' || !operators.includes(token.text)) return left;
      this.next();
      const right = this.parseBinary(level + 1);
      left = { k: 'binary', op: token.text, left, right, line: token.line };
    }
  }

  private parseUnary(): Expr {
    const token = this.peek();
    if (token.kind === 'op') {
      if (token.text === '!' || token.text === '-' || token.text === '+' || token.text === '++' || token.text === '--') {
        this.next();
        const operand = this.parseUnary();
        return { k: 'unary', op: token.text, operand, line: token.line };
      }
      if (token.text === '~') {
        throw new CppSyntaxError('the bitwise operators are not supported in the code lab yet', token.line);
      }
      if (token.text === '(' && this.isTypeStart(1) && this.isOp(')', 2)) {
        this.next();
        const type = this.parseType();
        this.expectOp(')');
        const operand = this.parseUnary();
        return { k: 'cast', type, operand, line: token.line };
      }
    }
    return this.parsePostfix(this.parsePrimary());
  }

  private parsePostfix(start: Expr): Expr {
    let expr = start;
    for (;;) {
      if (this.isOp('(')) {
        const token = this.next();
        expr = { k: 'call', callee: expr, args: this.parseArguments(')'), line: token.line };
        continue;
      }
      if (this.isOp('[')) {
        const token = this.next();
        const index = this.parseExpression();
        this.expectOp(']');
        expr = { k: 'index', object: expr, index, line: token.line };
        continue;
      }
      if (this.isOp('.')) {
        const token = this.next();
        const name = this.expectId('a member name').text;
        if (this.isOp('(')) {
          this.next();
          expr = { k: 'method', object: expr, name, args: this.parseArguments(')'), line: token.line };
        } else {
          throw new CppSyntaxError(`member '${name}' is not supported in the code lab yet`, token.line);
        }
        continue;
      }
      if (this.isOp('++') || this.isOp('--')) {
        const token = this.next();
        expr = { k: 'postfix', op: token.text, operand: expr, line: token.line };
        continue;
      }
      return expr;
    }
  }

  private parseArguments(close: string): Expr[] {
    const args: Expr[] = [];
    if (this.isOp(close)) {
      this.next();
      return args;
    }
    for (;;) {
      args.push(this.parseExpression());
      if (this.isOp(',')) {
        this.next();
        continue;
      }
      break;
    }
    this.expectOp(close);
    return args;
  }

  private parseBracedInit(): Expr {
    const line = this.expectOp('{').line;
    const items: Expr[] = [];
    if (!this.isOp('}')) {
      for (;;) {
        items.push(this.parseExpression());
        if (this.isOp(',')) {
          this.next();
          if (this.isOp('}')) break;
          continue;
        }
        break;
      }
    }
    this.expectOp('}');
    return { k: 'initList', items, line };
  }

  private parsePrimary(): Expr {
    const token = this.peek();

    if (token.kind === 'num') {
      this.next();
      const text = token.text.replace(/[uUlLfF]+$/, '');
      const isFloat = /[.eE]/.test(text) && !/^0[xX]/.test(text);
      return { k: 'num', value: Number(text), isFloat, line: token.line };
    }
    if (token.kind === 'str') {
      this.next();
      return { k: 'str', value: token.value ?? '', line: token.line };
    }
    if (token.kind === 'char') {
      this.next();
      return { k: 'char', value: token.value ?? '\0', line: token.line };
    }
    if (this.isOp('(')) {
      this.next();
      const inner = this.parseExpression();
      this.expectOp(')');
      return inner;
    }
    if (this.isOp('{')) return this.parseBracedInit();
    if (this.isOp('[')) this.fail('array literals are not supported; use a vector');

    if (token.kind === 'id') {
      if (token.text === 'true' || token.text === 'false') {
        this.next();
        return { k: 'bool', value: token.text === 'true', line: token.line };
      }
      if (token.text === 'nullptr' || token.text === 'NULL') {
        this.next();
        return { k: 'null', line: token.line };
      }
      if (token.text === 'sizeof') {
        throw new CppSyntaxError('sizeof is not supported in the code lab yet', token.line);
      }
      if (token.text === 'std' && this.isOp('::', 1)) {
        this.next();
        this.next();
        const name = this.expectId('a name after std::');
        return { k: 'name', name: name.text, line: name.line };
      }
      this.next();
      return { k: 'name', name: token.text, line: token.line };
    }

    this.fail('Expected an expression');
  }

  // --------------------------------------------------------------- helpers

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.position + offset, this.tokens.length - 1)];
  }

  private next(): Token {
    const token = this.peek();
    if (token.kind !== 'eof') this.position += 1;
    return token;
  }

  private isOp(text: string, offset = 0): boolean {
    const token = this.peek(offset);
    return token.kind === 'op' && token.text === text;
  }

  private isId(text?: string, offset = 0): boolean {
    const token = this.peek(offset);
    return token.kind === 'id' && (text === undefined || token.text === text);
  }

  private expectOp(text: string): Token {
    if (!this.isOp(text)) this.fail(`Expected '${text}'`);
    return this.next();
  }

  private expectId(what: string): Token {
    if (this.peek().kind !== 'id') this.fail(`Expected ${what}`);
    return this.next();
  }

  private skipToSemicolon(): void {
    while (this.peek().kind !== 'eof' && !this.isOp(';')) this.next();
    if (this.isOp(';')) this.next();
  }

  private fail(message: string): never {
    const token = this.peek();
    const found = token.kind === 'eof' ? 'end of file' : `'${token.text}'`;
    throw new CppSyntaxError(`${message} (found ${found})`, token.line);
  }
}

/** Maps the spellings the lab accepts onto the handful of types it models. */
function canonicalType(base: string): string {
  if (base === 'float') return 'double';
  if (base === 'size_t' || /^u?int(8|16|32|64)_t$/.test(base)) return 'int';
  return base;
}
