import type { AlgorithmEngine, SequenceItem, SequenceSnapshot, StepType } from '../core/types';
import { markIndex } from './marks';
import { createRecorder } from './recorder';
import { asArrayInput } from './sorting';

interface SequenceConfig {
  id: string;
  name: string;
  mode: 'stack' | 'queue';
  summary: string;
  pseudocode: [string, string, string, string];
  addType: StepType;
  removeType: StepType;
  addMessage: (value: number) => string;
  removeMessage: (label: string) => string;
  doneMessage: (values: number[]) => string;
}

function sequenceSnapshot(mode: 'stack' | 'queue', items: SequenceItem[], caption: string): SequenceSnapshot {
  return { kind: 'sequence', mode, items: items.map((item) => ({ ...item })), caption };
}

/**
 * Both containers push onto one end and take from one end; only which end,
 * and therefore the order values come back out, differs.
 */
function sequenceEngine(config: SequenceConfig): AlgorithmEngine {
  return {
    meta: {
      id: config.id,
      name: config.name,
      category: 'Stacks & Queues',
      summary: config.summary,
      time: 'O(n)',
      space: 'O(n)',
      inputKind: 'array',
      pseudocode: config.pseudocode,
    },
    validate(input) {
      const values = asArrayInput(input).values;
      if (values.length === 0) return 'Add at least one value.';
      if (values.length > 12) return 'Keep the input at 12 values or fewer.';
      if (values.some((value) => !Number.isFinite(value))) return 'Every entry must be a finite number.';
      return null;
    },
    run(input) {
      const values = asArrayInput(input).values;
      const items: SequenceItem[] = [];
      const idPrefix = config.mode === 'stack' ? 's' : 'q';
      const lead = config.mode === 'stack' ? 'Top is the last value pushed' : 'Front is served first';
      const rec = createRecorder(() =>
        sequenceSnapshot(config.mode, items, `${lead} · ${items.length} item${items.length === 1 ? '' : 's'}`),
      );

      rec.add(
        'visit',
        0,
        config.mode === 'stack'
          ? `Push ${values.length} value${values.length === 1 ? '' : 's'} onto the stack.`
          : `Enqueue ${values.length} value${values.length === 1 ? '' : 's'} at the back of the queue.`,
      );

      for (const value of values) {
        items.push({ id: `${idPrefix}${items.length + 1}`, label: String(value) });
        rec.count('writes');
        rec.add(config.addType, 1, config.addMessage(value), [markIndex(items.length - 1, 'active')]);
      }

      while (items.length > 0) {
        const index = config.mode === 'stack' ? items.length - 1 : 0;
        const removed = items[index];
        rec.add(config.removeType, 3, config.removeMessage(removed.label), [markIndex(index, 'active')]);
        items.splice(index, 1);
      }

      rec.add('done', 3, config.doneMessage(values));
      return rec.steps;
    },
  };
}

export const stackPushPop = sequenceEngine({
  id: 'stack-push-pop',
  name: 'Stack Push & Pop',
  mode: 'stack',
  summary:
    'Pushes every value onto the top, then pops them back: the last value pushed is the first one taken off.',
  pseudocode: [
    'for each value:',
    '    stack.push(value)',
    'while stack is not empty:',
    '    value = stack.pop()',
  ],
  addType: 'push',
  removeType: 'pop',
  addMessage: (value) => `Push ${value}: it becomes the new top.`,
  removeMessage: (label) => `Pop ${label}: it was pushed last, so it leaves first.`,
  doneMessage: (values) => `Popped in reverse order: ${[...values].reverse().join(', ')}.`,
});

export const queueEnqueueDequeue = sequenceEngine({
  id: 'queue-enqueue-dequeue',
  name: 'Queue Enqueue & Dequeue',
  mode: 'queue',
  summary:
    'Enqueues every value at the back, then dequeues from the front: the first value added is the first one served.',
  pseudocode: [
    'for each value:',
    '    queue.enqueue(value)',
    'while queue is not empty:',
    '    value = queue.dequeue()',
  ],
  addType: 'enqueue',
  removeType: 'dequeue',
  addMessage: (value) => `Enqueue ${value}: it joins the back of the queue.`,
  removeMessage: (label) => `Dequeue ${label}: it is at the front, so it leaves first.`,
  doneMessage: (values) => `Served in insertion order: ${values.join(', ')}.`,
});
