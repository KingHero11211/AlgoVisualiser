import type { AlgorithmEngine, AlgorithmInput, CallFrame, Highlight } from '../core/types';
import { createRecorder } from './recorder';
import { asNumberInput } from './sorting';

function frame(name: string, args: { name: string; value: string }[]): Highlight {
  return { target: 'stack', id: `${name}(${args.map((a) => a.value).join(', ')})`, role: 'active' };
}

function validateFactorial(input: AlgorithmInput): string | null {
  const n = asNumberInput(input).n;
  if (!Number.isInteger(n) || n < 0) return 'Enter a whole number of 0 or more.';
  if (n > 10) return 'Keep n at 10 or fewer so the result fits in a number.';
  return null;
}

export const factorial: AlgorithmEngine = {
  meta: {
    id: 'factorial',
    name: 'Factorial (recursion)',
    category: 'Recursion',
    summary: 'Calls itself with n - 1 until it reaches the base case, then multiplies on the way back up the stack.',
    time: 'O(n)',
    space: 'O(n) call frames',
    inputKind: 'number',
    pseudocode: [
      'def factorial(n):',
      '    if n <= 1:',
      '        return 1',
      '    return n * factorial(n - 1)',
    ],
  },
  validate: validateFactorial,
  run(input) {
    const n = asNumberInput(input).n;
    const stack: CallFrame[] = [];
    let result: number | undefined;
    const rec = createRecorder(() => ({
      kind: 'callstack' as const,
      frames: stack.map((f) => ({ ...f, args: f.args.map((a) => ({ ...a })) })),
      result: result === undefined ? undefined : String(result),
    }));

    const call = (value: number): number => {
      const f: CallFrame = { name: 'factorial', args: [{ name: 'n', value: String(value) }] };
      stack.push(f);
      rec.add('call', 0, `Call factorial(${value}).`, [frame(f.name, f.args)]);
      if (value <= 1) {
        rec.add('return', 2, `Base case: factorial(${value}) returns 1.`, [frame(f.name, f.args)]);
        stack.pop();
        return 1;
      }
      rec.add('call', 3, `factorial(${value}) needs factorial(${value - 1}) before it can multiply.`, [frame(f.name, f.args)]);
      const inner = call(value - 1);
      const total = value * inner;
      rec.add('return', 3, `${value} × ${inner} = ${total}.`, [frame(f.name, f.args)]);
      stack.pop();
      return total;
    };

    const value = call(n);
    result = value;
    rec.add('done', 3, `factorial(${n}) = ${value}.`);
    return rec.steps;
  },
};

function validateFibonacci(input: AlgorithmInput): string | null {
  const n = asNumberInput(input).n;
  if (!Number.isInteger(n) || n < 0) return 'Enter a whole number of 0 or more.';
  if (n > 7) return 'Keep n at 7 or fewer: anything larger produces far too many calls to watch.';
  return null;
}

export const fibonacci: AlgorithmEngine = {
  meta: {
    id: 'fibonacci',
    name: 'Fibonacci (recursion)',
    category: 'Recursion',
    summary: 'Turns one call into two smaller calls. The tree of calls grows exponentially, which is the point of the trace.',
    time: 'O(2ⁿ)',
    space: 'O(n) call frames',
    inputKind: 'number',
    pseudocode: [
      'def fib(n):',
      '    if n <= 1:',
      '        return n',
      '    return fib(n - 1) + fib(n - 2)',
    ],
  },
  validate: validateFibonacci,
  run(input) {
    const n = asNumberInput(input).n;
    const stack: CallFrame[] = [];
    let result: number | undefined;
    const rec = createRecorder(() => ({
      kind: 'callstack' as const,
      frames: stack.map((f) => ({ ...f, args: f.args.map((a) => ({ ...a })) })),
      result: result === undefined ? undefined : String(result),
    }));

    const call = (value: number): number => {
      const f: CallFrame = { name: 'fib', args: [{ name: 'n', value: String(value) }] };
      stack.push(f);
      rec.add('call', 0, `Call fib(${value}).`, [frame(f.name, f.args)]);
      if (value <= 1) {
        rec.add('return', 2, `Base case: fib(${value}) returns ${value}.`, [frame(f.name, f.args)]);
        stack.pop();
        return value;
      }
      rec.add('call', 3, `fib(${value}) needs fib(${value - 1}) and fib(${value - 2}).`, [frame(f.name, f.args)]);
      const a = call(value - 1);
      const b = call(value - 2);
      const total = a + b;
      rec.add('return', 3, `${a} + ${b} = ${total}.`, [frame(f.name, f.args)]);
      stack.pop();
      return total;
    };

    const value = call(n);
    result = value;
    rec.add('done', 3, `fib(${n}) = ${value}.`);
    return rec.steps;
  },
};
