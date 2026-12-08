/** AST for the C++ subset: just enough syntax for teaching-sized algorithms. */

export interface TypeRef {
  /** 'int', 'double', 'char', 'bool', 'string', 'void', 'auto', 'vector', ... */
  base: string;
  /** Element type when `base` is 'vector'. */
  inner?: TypeRef;
}

export interface DeclItem {
  name: string;
  byRef: boolean;
  isArray: boolean;
  /** `int a[5]` -> the 5; null for `int a[] = {...}`. */
  arraySize: Expr | null;
  init: Expr | null;
  line: number;
}

export interface Param {
  name: string;
  type: TypeRef;
  byRef: boolean;
  /** `void f(int a[])` binds the caller's array, like a by-reference parameter. */
  isArray: boolean;
}

export type Expr =
  | { k: 'num'; value: number; isFloat: boolean; line: number }
  | { k: 'str'; value: string; line: number }
  | { k: 'char'; value: string; line: number }
  | { k: 'bool'; value: boolean; line: number }
  | { k: 'null'; line: number }
  | { k: 'name'; name: string; line: number }
  | { k: 'initList'; items: Expr[]; line: number }
  | { k: 'ctorArgs'; args: Expr[]; line: number }
  | { k: 'unary'; op: string; operand: Expr; line: number }
  | { k: 'postfix'; op: string; operand: Expr; line: number }
  | { k: 'binary'; op: string; left: Expr; right: Expr; line: number }
  | { k: 'assign'; op: string; target: Expr; value: Expr; line: number }
  | { k: 'ternary'; test: Expr; then: Expr; otherwise: Expr; line: number }
  | { k: 'cast'; type: TypeRef; operand: Expr; line: number }
  | { k: 'call'; callee: Expr; args: Expr[]; line: number }
  | { k: 'method'; object: Expr; name: string; args: Expr[]; line: number }
  | { k: 'index'; object: Expr; index: Expr; line: number };

export type Stmt =
  | { k: 'block'; body: Stmt[]; line: number }
  | { k: 'noop'; line: number }
  | { k: 'expr'; expr: Expr; line: number }
  | { k: 'decl'; type: TypeRef; items: DeclItem[]; line: number }
  | { k: 'if'; test: Expr; then: Stmt; otherwise: Stmt | null; line: number }
  | { k: 'for'; init: Stmt | null; test: Expr | null; update: Expr | null; body: Stmt; line: number }
  | { k: 'forRange'; type: TypeRef; item: DeclItem; iterable: Expr; body: Stmt; line: number }
  | { k: 'while'; test: Expr; body: Stmt; line: number }
  | { k: 'doWhile'; body: Stmt; test: Expr; line: number }
  | { k: 'return'; value: Expr | null; line: number }
  | { k: 'break'; line: number }
  | { k: 'continue'; line: number };

export interface FuncDef {
  name: string;
  params: Param[];
  body: Stmt;
  line: number;
  returnType: TypeRef;
}

export interface GlobalGroup {
  type: TypeRef;
  items: DeclItem[];
  line: number;
}

export interface Program {
  functions: Map<string, FuncDef>;
  /** Names declared with a prototype but (so far) no body. */
  prototypes: Set<string>;
  globals: GlobalGroup[];
}
