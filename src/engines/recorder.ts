import type { Counters, DataSnapshot, Highlight, Step, StepType } from '../core/types';

export interface Recorder {
  steps: Step[];
  add(type: StepType, line: number, message: string, highlights?: Highlight[]): void;
  count(key: keyof Counters, by?: number): void;
}

/**
 * Collects steps, attaching a snapshot of the current state and a copy of the
 * live counters to each one. Engines only ever mutate their own local data;
 * they never touch a component.
 */
export function createRecorder(snapshot: () => DataSnapshot): Recorder {
  const steps: Step[] = [];
  const counters: Counters = { comparisons: 0, swaps: 0, writes: 0 };

  return {
    steps,
    add(type, line, message, highlights) {
      steps.push({
        id: steps.length,
        type,
        line,
        message,
        highlights,
        state: snapshot(),
        counters: { ...counters, steps: steps.length + 1 },
      });
    },
    count(key, by = 1) {
      counters[key] = (counters[key] ?? 0) + by;
    },
  };
}
