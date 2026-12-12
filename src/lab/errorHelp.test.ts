import { describe, expect, it } from 'vitest';
import { describeError } from './errorHelp';

describe('describeError', () => {
  it('names a Python error and its line text', () => {
    const details = describeError('python', 'IndexError', 'IndexError: list index out of range');

    expect(details.name).toBe('IndexError');
    expect(details.detail).toBe('list index out of range');
    expect(details.meaning).toContain('position');
    expect(details.hint).toContain('index 0');
  });

  it('reads a C++ runtime message', () => {
    const details = describeError('cpp', null, 'RuntimeError: index 9 is out of range (size 3)');

    expect(details.name).toBe('Index out of range');
    expect(details.hint).toContain('.size()');
    expect(details.hint).not.toContain('len()');
  });

  it('keeps a Python hint and a C++ hint apart for the same problem', () => {
    const python = describeError('python', 'IndexError', 'IndexError: list index out of range');
    const cpp = describeError('cpp', null, 'RuntimeError: index 9 is out of range (size 3)');

    expect(python.meaning).toBe(cpp.meaning);
    expect(python.hint).not.toBe(cpp.hint);
    expect(cpp.hint).toContain('.size()');
  });

  it('names a C++ undeclared variable', () => {
    const details = describeError('cpp', null, "RuntimeError: 'y' was not declared in this scope");

    expect(details.name).toBe('Undeclared name');
    expect(details.detail).toBe("'y' was not declared in this scope");
    expect(details.meaning).toContain('name');
    expect(details.hint).toContain('scope');
    expect(details.hint).not.toContain('len()');
  });

  it('names a C++ type problem', () => {
    const details = describeError('cpp', null, 'RuntimeError: this value is not a number');

    expect(details.name).toBe('Type mismatch');
    expect(details.meaning).toContain('wrong kind');
    expect(details.hint).toContain('double');
  });

  it('names a C++ stack overflow', () => {
    const details = describeError('cpp', null, 'RuntimeError: stack overflow: the recursion is too deep');

    expect(details.name).toBe('Stack overflow');
    expect(details.meaning).toContain('itself');
    expect(details.hint).toContain('base case');
  });

  it('names a bad array or vector size', () => {
    const details = describeError('cpp', null, "RuntimeError: array 'grid' needs a positive size");

    expect(details.name).toBe('Bad size');
    expect(details.meaning).toContain('size');
    expect(details.hint).toContain('1 or more');
  });

  it('names a method call on an empty vector', () => {
    const details = describeError('cpp', null, 'RuntimeError: pop_back() on an empty vector');

    expect(details.name).toBe('Empty vector');
    expect(details.hint).toContain('pop_back()');
  });

  it('names a bad declaration', () => {
    const details = describeError(
      'cpp',
      null,
      'RuntimeError: a braced list is only valid in a declaration',
    );

    expect(details.name).toBe('Bad declaration');
    expect(details.hint).toContain('braced list');
  });

  it('calls a missing reference name undeclared', () => {
    const details = describeError('cpp', null, "RuntimeError: reference 'r' needs an existing variable");

    expect(details.name).toBe('Undeclared name');
    expect(details.hint).toContain('scope');
  });

  it('names an unsupported C++ method', () => {
    const details = describeError(
      'cpp',
      null,
      "RuntimeError: vector has no 'erase' method in the code lab",
    );

    expect(details.name).toBe('Not supported here');
    expect(details.hint).toContain('simpler form');
  });

  it('names a bad cin value', () => {
    const details = describeError(
      'cpp',
      null,
      'RuntimeError: cin >> expected a whole number, but the input has "five"',
    );

    expect(details.name).toBe('Bad value');
    expect(details.hint).toContain('whole number');
  });

  it('explains a C++ syntax error', () => {
    expect(describeError('cpp', null, "Syntax error: expected ';'").name).toBe('Syntax error');
  });

  it('explains a timeout in both languages', () => {
    expect(describeError('cpp', null, 'Execution stopped after 1,000,000 statements.').name).toBe(
      'Infinite loop',
    );
    expect(describeError('python', 'Timeout', 'Execution timed out (5s).').name).toBe('Timeout');
  });

  it('still gives help for an unknown error', () => {
    const details = describeError('python', 'WeirdError', 'WeirdError: something odd');

    expect(details.name).toBe('WeirdError');
    expect(details.meaning).not.toBe('');
    expect(details.hint).not.toBe('');
  });
});
