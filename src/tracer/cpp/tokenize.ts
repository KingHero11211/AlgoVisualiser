/**
 * Tokenizer for the C++ subset the code lab can trace.
 *
 * Every token keeps its 1-based source line because the tracer reports one step
 * per executed line. Object-like `#define NAME value` constants are recorded and
 * expanded where the name is used; every other preprocessor line is skipped
 * (nothing is compiled). Comments hand their newlines back to the line counter,
 * so line numbers stay right.
 */

import { CppSyntaxError } from './errors';

export type TokenKind = 'num' | 'str' | 'char' | 'id' | 'op' | 'eof';

export interface Token {
  kind: TokenKind;
  text: string;
  /** 1-based line in the pasted source. */
  line: number;
  /** Unescaped contents for string and char literals. */
  value?: string;
}

const OPERATORS = [
  '<<=',
  '>>=',
  '->',
  '<<',
  '>>',
  '<=',
  '>=',
  '==',
  '!=',
  '&&',
  '||',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '::',
  '+',
  '-',
  '*',
  '/',
  '%',
  '=',
  '<',
  '>',
  '!',
  '(',
  ')',
  '{',
  '}',
  '[',
  ']',
  ',',
  ';',
  ':',
  '.',
  '?',
  '&',
  '|',
  '~',
  '^',
];

const SUFFIXES = 'uUlLfF';

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= '0' && ch <= '9';
}

function isIdentStart(ch: string | undefined): boolean {
  return ch !== undefined && ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_');
}

function isIdentChar(ch: string | undefined): boolean {
  return isIdentStart(ch) || isDigit(ch);
}

const ESCAPES: Record<string, string> = {
  n: '\n',
  t: '\t',
  r: '\r',
  '0': '\0',
  a: '\u0007',
  b: '\b',
  f: '\f',
  v: '\v',
  '\\': '\\',
  "'": "'",
  '"': '"',
  '?': '?',
};

export function tokenize(source: string, macros = new Map<string, Token[]>()): Token[] {
  const tokens: Token[] = [];
  const length = source.length;
  let index = 0;
  let line = 1;

  const push = (kind: TokenKind, text: string, value?: string) => {
    tokens.push({ kind, text, line, value });
  };

  const atLineStart = (position: number): boolean => {
    const start = source.lastIndexOf('\n', position - 1) + 1;
    return source.slice(start, position).trim() === '';
  };

  /**
   * Records `#define NAME value`; includes and the other directives are skipped,
   * since nothing is compiled. The body is tokenized with the macros known so
   * far, so a constant may be written in terms of an earlier one.
   */
  const defineConstant = (directive: string): void => {
    const match = /^\s*define\s+([A-Za-z_]\w*)([\s\S]*)$/.exec(directive);
    if (!match) return;
    const [, name, rest] = match;
    if (rest.startsWith('(')) {
      throw new CppSyntaxError('function-like macros are not supported in the code lab yet', line);
    }
    const body = rest.trim();
    if (!body) {
      throw new CppSyntaxError(`'${name}' has no value: the lab only supports object-like #define constants`, line);
    }
    macros.set(name, tokenize(body, macros).filter((token) => token.kind !== 'eof'));
  };

  const readEscape = (): string => {
    // `index` points at the backslash.
    const next = source[index + 1];
    if (next === undefined) throw new CppSyntaxError('Unterminated escape sequence', line);
    if (next === '\n') {
      index += 2;
      line += 1;
      return '';
    }
    if (next === 'x') {
      let hex = '';
      let cursor = index + 2;
      while (cursor < length && /[0-9a-fA-F]/.test(source[cursor])) {
        hex += source[cursor];
        cursor += 1;
      }
      if (!hex) throw new CppSyntaxError('Invalid \\x escape', line);
      index = cursor;
      return String.fromCharCode(Number.parseInt(hex, 16));
    }
    const mapped = ESCAPES[next];
    if (mapped === undefined) throw new CppSyntaxError(`Unknown escape '\\${next}'`, line);
    index += 2;
    return mapped;
  };

  while (index < length) {
    const ch = source[index];

    if (ch === '\n') {
      line += 1;
      index += 1;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      index += 1;
      continue;
    }
    if (ch === '\\' && source[index + 1] === '\n') {
      index += 2;
      line += 1;
      continue;
    }
    if (ch === '/' && source[index + 1] === '/') {
      while (index < length && source[index] !== '\n') index += 1;
      continue;
    }
    if (ch === '/' && source[index + 1] === '*') {
      index += 2;
      while (index < length && !(source[index] === '*' && source[index + 1] === '/')) {
        if (source[index] === '\n') line += 1;
        index += 1;
      }
      index += 2;
      continue;
    }
    if (ch === '#' && atLineStart(index)) {
      index += 1;
      let directive = '';
      while (index < length && source[index] !== '\n') {
        if (source[index] === '\\' && source[index + 1] === '\n') {
          index += 2;
          line += 1;
          continue;
        }
        directive += source[index];
        index += 1;
      }
      defineConstant(directive);
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startLine = line;
      const start = index;
      index += 1;
      let value = '';
      while (index < length && source[index] !== quote) {
        const current = source[index];
        if (current === '\n') {
          throw new CppSyntaxError(
            quote === '"' ? 'Unterminated string literal' : 'Unterminated character literal',
            startLine,
          );
        }
        if (current === '\\') {
          value += readEscape();
          continue;
        }
        value += current;
        index += 1;
      }
      if (index >= length) {
        throw new CppSyntaxError(
          quote === '"' ? 'Unterminated string literal' : 'Unterminated character literal',
          startLine,
        );
      }
      index += 1;
      push(quote === '"' ? 'str' : 'char', source.slice(start, index), value);
      continue;
    }
    if (isDigit(ch) || (ch === '.' && isDigit(source[index + 1]))) {
      const start = index;
      if (ch === '0' && (source[index + 1] === 'x' || source[index + 1] === 'X')) {
        index += 2;
        while (index < length && /[0-9a-fA-F]/.test(source[index])) index += 1;
      } else {
        while (isDigit(source[index])) index += 1;
        if (source[index] === '.') {
          index += 1;
          while (isDigit(source[index])) index += 1;
        }
        if (source[index] === 'e' || source[index] === 'E') {
          index += 1;
          if (source[index] === '+' || source[index] === '-') index += 1;
          while (isDigit(source[index])) index += 1;
        }
      }
      while (index < length && SUFFIXES.includes(source[index])) index += 1;
      push('num', source.slice(start, index));
      continue;
    }
    if (isIdentStart(ch)) {
      const start = index;
      while (index < length && isIdentChar(source[index])) index += 1;
      const text = source.slice(start, index);
      const expansion = macros.get(text);
      if (expansion) {
        // A macro expands on the line that uses it, one level deep.
        for (const token of expansion) tokens.push({ ...token, line });
        continue;
      }
      push('id', text);
      continue;
    }
    const operator = OPERATORS.find((candidate) => source.startsWith(candidate, index));
    if (!operator) throw new CppSyntaxError(`Unexpected character '${ch}'`, line);
    push('op', operator);
    index += operator.length;
  }

  tokens.push({ kind: 'eof', text: '', line });
  return tokens;
}
