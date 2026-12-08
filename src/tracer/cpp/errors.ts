/** Errors thrown while reading or running a pasted C++ program. */

export class CppSyntaxError extends Error {
  readonly line: number;
  readonly isSyntax = true;

  constructor(message: string, line: number) {
    super(message);
    this.name = 'CppSyntaxError';
    this.line = line;
  }
}

export type RuntimeErrorKind = 'error' | 'timeout';

export class CppRuntimeError extends Error {
  readonly line: number;
  readonly kind: RuntimeErrorKind;
  readonly isSyntax = false;

  constructor(message: string, line: number, kind: RuntimeErrorKind = 'error') {
    super(message);
    this.name = 'CppRuntimeError';
    this.line = line;
    this.kind = kind;
  }
}
