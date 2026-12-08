import { describe, expect, it } from 'vitest';
import { displayValue, normalizeTrace } from './normalize';
import type { RawEvent } from './types';

const moduleFrame = [{ name: '<module>', args: [] as [] }];

function rawEvent(partial: Partial<RawEvent> & Pick<RawEvent, 'event' | 'line' | 'variables'>): RawEvent {
  return {
    func: '<module>',
    depth: 1,
    frames: moduleFrame,
    ...partial,
  };
}

describe('displayValue', () => {
  it('renders Python-ish text for JSON-safe values', () => {
    expect(displayValue(null)).toBe('None');
    expect(displayValue(true)).toBe('True');
    expect(displayValue(10)).toBe('10');
    expect(displayValue('hi')).toBe('"hi"');
    expect(displayValue([9, 1, 2, 5])).toBe('[9, 1, 2, 5]');
    expect(displayValue({ a: 1, b: [true, null] })).toBe('{a: 1, b: [True, None]}');
  });
});

describe('normalizeTrace', () => {
  it('turns line events into messages with the source line', () => {
    const source = ['total = 0', 'for i in range(5):', '    total += i'];
    const steps = normalizeTrace(
      [
        rawEvent({ event: 'call', line: 1, variables: {} }),
        rawEvent({ event: 'line', line: 1, variables: { total: 0 } }),
        rawEvent({ event: 'line', line: 2, variables: { total: 10, i: 4 } }),
      ],
      source,
    );

    expect(steps[0].message).toBe('Start of program');
    expect(steps[1].message).toBe('Line 1: total = 0');
    expect(steps[2].message).toBe('Line 2: for i in range(5):');
    expect(steps[2].line).toBe(2);
  });

  it('marks variables that changed since the previous step', () => {
    const steps = normalizeTrace(
      [
        rawEvent({ event: 'line', line: 1, variables: { total: 0 } }),
        rawEvent({ event: 'line', line: 3, variables: { total: 10, i: 4 } }),
      ],
      ['total = 0', 'for i in range(5):', '    total += i'],
    );

    expect(steps[0].changedVariables).toEqual(['total']);
    expect(steps[1].variables).toEqual({ total: '10', i: '4' });
    expect(steps[1].changedVariables).toEqual(['total', 'i']);
    expect(steps[1].state).toEqual({
      kind: 'variables',
      rows: [
        { name: 'total', value: '10', changed: true },
        { name: 'i', value: '4', changed: true },
      ],
    });
  });

  it('describes calls and returns with argument values', () => {
    const frames: RawEvent['frames'] = [
      { name: '<module>', args: [] },
      { name: 'factorial', args: [['n', 4]] },
    ];
    const steps = normalizeTrace(
      [
        rawEvent({ event: 'call', line: 1, func: 'factorial', depth: 2, frames, variables: { n: 4 } }),
        rawEvent({ event: 'return', line: 2, func: 'factorial', depth: 2, frames, variables: { n: 1 }, returnValue: 1 }),
      ],
      ['def factorial(n):', '    if n <= 1:'],
    );

    expect(steps[0].message).toBe('Calling factorial(n=4)');
    expect(steps[0].callStack).toEqual([
      { name: '(module)', args: [] },
      { name: 'factorial', args: [{ name: 'n', value: '4' }] },
    ]);
    expect(steps[1].message).toBe('factorial returned 1');
    expect(steps[1].depth).toBe(2);
  });

  it('formats exception events with type, message and line', () => {
    const [step] = normalizeTrace(
      [
        rawEvent({
          event: 'exception',
          line: 1,
          variables: { x: 1 },
          exception: { type: 'ZeroDivisionError', message: 'division by zero' },
        }),
      ],
      ['x = 1 / 0'],
    );

    expect(step.message).toBe('ZeroDivisionError: division by zero (line 1)');
    expect(step.type).toBe('exception');
  });

  it('attaches captured output to the step that follows it', () => {
    const [step] = normalizeTrace(
      [rawEvent({ event: 'line', line: 2, variables: {}, output: '24\n' })],
      ['def factorial(n):', 'print(factorial(4))'],
    );

    expect(step.output).toBe('24\n');
  });
});
