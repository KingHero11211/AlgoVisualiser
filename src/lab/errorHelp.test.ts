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
